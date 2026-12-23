const API = "https://api.github.com";
const RAW = "https://raw.githubusercontent.com";
const TIMEOUT_MS = 10_000;
/** Answers kept until the desktop starts again. */
const MOST_ANSWERS = 200;

export type Text = string | null | undefined;

export interface Person {
  readonly login: string;
  readonly avatar_url?: Text;
}

export interface Profile extends Person {
  readonly name?: Text;
  readonly bio?: Text;
  readonly blog?: Text;
  readonly company?: Text;
  readonly location?: Text;
  readonly followers?: number;
  readonly following?: number;
  readonly public_repos?: number;
  readonly created_at?: Text;
}

export interface Project {
  readonly name: string;
  readonly full_name: string;
  readonly description?: Text;
  readonly homepage?: Text;
  readonly language?: Text;
  readonly default_branch?: string;
  readonly stargazers_count?: number;
  readonly forks_count?: number;
  readonly subscribers_count?: number;
  readonly open_issues_count?: number;
  readonly pushed_at?: Text;
  readonly fork?: boolean;
  readonly topics?: readonly string[];
  readonly license?: { readonly spdx_id?: Text } | null;
}

export interface Commit {
  readonly sha: string;
  readonly author?: Person | null;
  readonly commit: {
    readonly message: string;
    readonly author?: { readonly name?: Text; readonly date?: Text } | null;
  };
  readonly files?: readonly {
    readonly filename: string;
    readonly status?: string;
    readonly additions?: number;
    readonly deletions?: number;
    readonly patch?: string;
  }[];
}

export interface Issue {
  readonly number: number;
  readonly title: string;
  readonly state?: string;
  readonly user?: Person | null;
  readonly comments?: number;
  readonly created_at?: Text;
  readonly body_html?: Text;
  readonly labels?: readonly { readonly name?: Text }[];
}

export interface Release {
  readonly name?: Text;
  readonly tag_name: string;
  readonly published_at?: Text;
  readonly body_html?: Text;
  readonly assets?: readonly {
    readonly name: string;
    readonly size?: number;
    readonly browser_download_url: string;
  }[];
}

export interface TreeEntry {
  readonly path: string;
  readonly type: "blob" | "tree" | "commit";
  readonly size?: number;
}

/** Why GitHub gave no answer, in words for people. */
export class GitHubError extends Error {}

export interface Answer {
  readonly text: string;
  /** How many pages the whole list has. */
  readonly pages: number;
}

const answers = new Map<string, Answer>();

const timeFormat = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "2-digit",
});

const explain = ({ status, headers }: Response): string => {
  if (status === 404 || status === 422) return "GitHub has no such page.";
  if (status === 409) return "This project is empty.";
  const reset = Number(headers.get("x-ratelimit-reset"));
  if (headers.get("x-ratelimit-remaining") === "0" && reset > 0) {
    return `GitHub only answers so many questions an hour. It answers again at ${timeFormat.format(reset * 1000)}.`;
  }
  return "GitHub doesn't answer right now. Please try again later.";
};

const request = async (
  address: string,
  signal: AbortSignal,
  accept: string,
): Promise<Answer> => {
  const known = answers.get(address);
  if (known) return known;
  const response = await fetch(address, {
    headers: { accept },
    signal: AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]),
  });
  if (!response.ok) throw new GitHubError(explain(response));
  const last = /[?&]page=(\d+)[^>]*>; rel="last"/.exec(
    response.headers.get("link") ?? "",
  );
  const answer = {
    text: await response.text(),
    pages: Number(last?.[1] ?? 1),
  };
  const [oldest] = answers.keys();
  if (answers.size >= MOST_ANSWERS && oldest) answers.delete(oldest);
  answers.set(address, answer);
  return answer;
};

/** Asks GitHub for one page. */
export class GitHub {
  constructor(private readonly signal: AbortSignal) {}

  /** `rendered` turns the text people wrote into HTML. */
  ask(path: string, rendered = false): Promise<Answer> {
    const type = rendered ? "html+json" : "json";
    return request(API + path, this.signal, `application/vnd.github.${type}`);
  }

  async rendered(path: string): Promise<string> {
    const type = "application/vnd.github.html";
    return (await request(API + path, this.signal, type)).text;
  }

  /** Doesn't count for the limit. */
  async file(path: string): Promise<string> {
    return (await request(`${RAW}/${path}`, this.signal, "*/*")).text;
  }
}

/** For things a page can do without. */
export const optional = async <Result>(
  work: Promise<Result>,
): Promise<Result | null> => {
  try {
    return await work;
  } catch {
    return null;
  }
};
