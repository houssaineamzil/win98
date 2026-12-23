import { iconFor } from "@/system/apps";
import { typeOf } from "@/system/files";
import {
  type Commit,
  type GitHub,
  GitHubError,
  optional,
  type Project,
  type TreeEntry,
} from "./api";
import type { HtmlPage } from "./html";
import { type Html, html, trusted } from "./html";
import {
  ago,
  colorOf,
  count,
  drawPage,
  encodePath,
  icon,
  languageMark,
  link,
  person,
  SITE,
  sizeText,
  website,
} from "./parts";
import { entriesIn, type Place, splitPlace, withPictures } from "./tree";

const LONGEST_TEXT = 1_000_000;
const MOST_LINES = 5000;
const MOST_FOUND_FILES = 4000;

export type ProjectTab = "code" | "issues" | "pulls";

const tabs = [
  ["code", "", "Code", "notepad_file-1"],
  ["issues", "/issues", "Issues", "msg_warning-2"],
  ["pulls", "/pulls", "Pull requests", "network_drive-1"],
] as const;

export const readProject = async (
  github: GitHub,
  name: string,
): Promise<Project> => {
  const project: Project = JSON.parse(
    (await github.ask(`/repos/${name}`)).text,
  );
  return project;
};

/** Searching has a limit of its own, much higher than the rest. */
const countPulls = async (github: GitHub, name: string): Promise<number> => {
  const { total_count }: { readonly total_count: number } = JSON.parse(
    (
      await github.ask(
        `/search/issues?q=repo:${name}+type:pr+state:open&per_page=1`,
      )
    ).text,
  );
  return total_count;
};

interface ProjectPage {
  readonly address: string;
  readonly project: Project;
  readonly tab: ProjectTab;
  readonly title: string;
  readonly body: Html;
  readonly base?: string;
}

/** The top and the tabs, the same on every page of a project. */
export const drawProjectPage = async (
  github: GitHub,
  { project, tab, body, ...page }: ProjectPage,
): Promise<HtmlPage> => {
  const pulls = await optional(countPulls(github, project.full_name));
  const home = `${SITE}/${project.full_name}`;
  const [owner = ""] = project.full_name.split("/");
  const counts = {
    code: null,
    issues: pulls === null ? null : (project.open_issues_count ?? 0) - pulls,
    pulls,
  };
  const signIn = "You need to be signed in to GitHub for this.";
  return drawPage({
    ...page,
    body: html`<div class="top"><div class="name">${icon("directory_closed-1")}
${link(`${SITE}/${owner}`, owner)} / <b>${link(home, project.name)}</b></div>
<span><button disabled title="${signIn}">Watch</button> ${count(project.subscribers_count)}</span>
<span><button disabled title="${signIn}">Star</button> ${count(project.stargazers_count)}</span>
<span><button disabled title="${signIn}">Fork</button> ${count(project.forks_count)}</span></div>
<nav class="tabs">${tabs.map(
      ([id, path, label, picture]) =>
        html`<a href="${home}${path}"${id === tab && html` class="chosen" aria-current="page"`}>${icon(picture)} ${label}${counts[id] !== null && html` (${count(counts[id])})`}</a>`,
    )}</nav>
<div class="panel sheet">${body}</div>`,
  });
};

const readBranches = async (
  github: GitHub,
  name: string,
): Promise<readonly string[]> => {
  const branches: readonly { readonly name: string }[] = JSON.parse(
    (await github.ask(`/repos/${name}/branches?per_page=100`)).text,
  );
  return branches.map((branch) => branch.name);
};

/** Where an address inside the project points. */
export const findPlace = async (
  github: GitHub,
  project: Project,
  text: string,
): Promise<Place & { readonly branches: readonly string[] }> => {
  const main = project.default_branch ?? "main";
  const branches =
    (await optional(readBranches(github, project.full_name))) ?? [];
  return { ...splitPlace(text, branches, main), branches };
};

interface Folder {
  readonly entries: readonly TreeEntry[];
  /** Every file of the project, for "Find file". */
  readonly files: readonly string[];
}

const readFolder = async (
  github: GitHub,
  name: string,
  { ref, path }: Place,
): Promise<Folder> => {
  const {
    tree,
    truncated,
  }: { readonly tree: readonly TreeEntry[]; readonly truncated?: boolean } =
    JSON.parse(
      (
        await github.ask(
          `/repos/${name}/git/trees/${encodeURIComponent(ref)}?recursive=1`,
        )
      ).text,
    );
  const files = tree
    .filter(({ type }) => type === "blob")
    .map((entry) => entry.path)
    .slice(0, MOST_FOUND_FILES);
  if (!truncated) {
    const entries = entriesIn(tree, path);
    if (path && entries.length === 0) {
      throw new GitHubError("GitHub has no such folder.");
    }
    return { entries, files };
  }
  // Too big for one answer: ask for just this folder.
  const contents: readonly {
    readonly path: string;
    readonly type: string;
    readonly size?: number;
  }[] = JSON.parse(
    (
      await github.ask(
        `/repos/${name}/contents/${encodePath(path)}?ref=${encodeURIComponent(ref)}`,
      )
    ).text,
  );
  return {
    files,
    entries: entriesIn(
      contents.map((entry) => ({
        ...entry,
        type: entry.type === "dir" ? "tree" : "blob",
      })),
      path,
    ),
  };
};

const placeAddress = (
  project: Project,
  kind: "tree" | "blob" | "commits",
  ref: string,
  path = "",
): string =>
  `${SITE}/${project.full_name}/${kind}/${encodePath(ref)}${path && `/${encodePath(path)}`}`;

/** `project / src / main.c`, each part a link. */
const crumbs = (project: Project, { ref, path }: Place): Html => {
  const parts = path.split("/").filter(Boolean);
  return html`<div class="crumbs"><b>${link(placeAddress(project, "tree", ref), project.name)}</b>${parts.map(
    (part, index) =>
      index === parts.length - 1
        ? html` / <b>${part}</b>`
        : html` / ${link(placeAddress(project, "tree", ref, parts.slice(0, index + 1).join("/")), part)}`,
  )}</div>`;
};

const fileRow = (
  project: Project,
  ref: string,
  { path, type, size }: TreeEntry,
): Html => {
  const name = path.slice(path.lastIndexOf("/") + 1);
  const kind = type === "blob" ? "file" : "folder";
  const entry = { name, kind, path: `C:\\${name}` } as const;
  return html`<tr><td>${icon(iconFor(entry))} ${
    // Another project inside this one has no page of its own here.
    type === "commit"
      ? name
      : link(placeAddress(project, type, ref, path), name)
  }</td><td>${type === "commit" ? "Other project" : typeOf(entry)}</td><td class="number">${sizeText(size)}</td></tr>`;
};

const branchMenu = (
  project: Project,
  { ref, path }: Place,
  branches: readonly string[],
): Html => html`<details class="menu"><summary class="button">Branch: <b>${ref}</b> <i class="arrow"></i></summary>
<div class="popup window" data-tags="${project.full_name}"><div class="title">Switch branches/tags<button type="button" data-close aria-label="Close">×</button></div>
<input data-filter aria-label="Filter" placeholder="Filter..." autocomplete="off">
<div class="tabs"><button type="button" class="chosen" data-list="branches">Branches</button><button type="button" data-list="tags">Tags</button></div>
<div class="choices" data-choices="branches">${branches.map(
  (name) =>
    html`<a href="${placeAddress(project, "tree", name, path)}"${name === ref && html` class="chosen"`}>${name}</a>`,
)}</div><div class="choices" data-choices="tags" hidden></div></div></details>`;

const downloadMenu = (project: Project, ref: string): Html => {
  const name = project.full_name;
  return html`<details class="menu right"><summary class="button">Clone or download <i class="arrow"></i></summary>
<div class="popup clone"><button type="button" data-ssh="git@github.com:${name}.git" data-https="${SITE}/${name}.git">Use SSH</button>
<h2>Clone with <span>HTTPS</span></h2><p>Use Git or check out with this address.</p>
<div class="copy"><input readonly aria-label="Address" value="${SITE}/${name}.git"><button type="button" data-copy>Copy</button></div>
<a class="button" href="${SITE}/${name}/archive/${encodePath(ref)}.zip">Download ZIP</a></div></details>`;
};

const finder = (
  project: Project,
  ref: string,
  files: readonly string[],
): Html => html`<details class="menu right"><summary class="button">Find file</summary>
<div class="popup window" data-find="${placeAddress(project, "blob", ref)}" data-files="${JSON.stringify(files)}"><div class="title">Find file<button type="button" data-close aria-label="Close">×</button></div>
<input aria-label="Name of the file" placeholder="Type a name..." autocomplete="off"><div class="choices"></div></div></details>`;

export const firstLine = (message: string): string =>
  message.split("\n", 1)[0] ?? "";

const lastCommit = (project: Project, commit: Commit): Html =>
  html`<fieldset><legend>Last commit</legend>${person(commit.author, commit.commit.author?.name)}
<span class="message">${link(`${SITE}/${project.full_name}/commit/${commit.sha}`, firstLine(commit.commit.message))}</span>
<span class="when"><code>${commit.sha.slice(0, 7)}</code> ${ago(commit.commit.author?.date)}</span></fieldset>`;

const languageBar = (bytes: Readonly<Record<string, number>>): Html | null => {
  const all = Object.entries(bytes);
  const total = all.reduce((sum, [, size]) => sum + size, 0);
  if (total === 0) return null;
  const shown = all.slice(0, 6);
  const rest = all.slice(6).reduce((sum, [, size]) => sum + size, 0);
  const languages = rest > 0 ? [...shown, ["Other", rest] as const] : shown;
  const share = (size: number) => ((size / total) * 100).toFixed(1);
  return html`<div class="facts languages">${languages.map(
    ([name, size]) =>
      html`<span>${languageMark(name)} ${name} <small>${share(size)}%</small></span>`,
  )}</div><div class="bar">${languages.map(
    ([name, size]) =>
      html`<i title="${name}" style="width:${share(size)}%;background:${colorOf(name)}"></i>`,
  )}</div>`;
};

/** How long a list is, from asking for it one item at a time. */
const countOf = async (github: GitHub, path: string): Promise<number> => {
  const { text, pages } = await github.ask(path);
  // An empty list may still have spaces in it.
  return pages > 1 ? pages : /\S/.test(text.replace(/[[\]]/g, "")) ? 1 : 0;
};

const counted = (value: number, one: string, many = `${one}s`): Html =>
  html`<b>${count(value)}</b> ${value === 1 ? one : many}`;

const summary = async (
  github: GitHub,
  project: Project,
  commits: number | null,
  branches: number,
): Promise<Html> => {
  const name = project.full_name;
  const home = `${SITE}/${name}`;
  const [languages, releases, people] = await Promise.all([
    optional(github.ask(`/repos/${name}/languages`)),
    optional(countOf(github, `/repos/${name}/releases?per_page=1`)),
    optional(countOf(github, `/repos/${name}/contributors?per_page=1&anon=1`)),
  ]);
  const bytes: Readonly<Record<string, number>> = JSON.parse(
    languages?.text ?? "{}",
  );
  const facts = [
    commits !== null &&
      html`${icon("file_set-1")} <a href="${home}/commits">${counted(commits, "commit")}</a>`,
    html`${icon("tree-1")} <a href="${home}/branches">${counted(branches, "branch", "branches")}</a>`,
    releases !== null &&
      html`${icon("installer_generic_old-1")} <a href="${home}/releases">${counted(releases, "release")}</a>`,
    people !== null &&
      html`${icon("users-1")} <a href="${home}/graphs/contributors">${counted(people, "contributor")}</a>`,
    project.license?.spdx_id && project.license.spdx_id !== "NOASSERTION"
      ? html`${icon("keys-1")} ${project.license.spdx_id}`
      : false,
  ].filter((fact) => fact !== false);
  return html`<div class="summary"><div class="facts">${facts.map((fact) => html`<span>${fact}</span>`)}</div>${languageBar(bytes)}</div>`;
};

const readme = (
  project: Project,
  place: Place,
  markup: string,
): Html => html`<div class="readme"><h2>${icon("help_book_cool-1")} ${place.path.slice(place.path.lastIndexOf("/") + 1)}</h2>
<article>${trusted(withPictures(markup.slice(0, LONGEST_TEXT), project.full_name, place))}</article></div>`;

const README = /(?:^|\/)readme(?:\.[a-z]+)?$/i;

/** The files of a project, or of one of its folders. */
export const drawFolder = async (
  github: GitHub,
  address: string,
  project: Project,
  text: string,
): Promise<HtmlPage> => {
  const name = project.full_name;
  const { branches, ...place } = await findPlace(github, project, text);
  const { ref, path } = place;
  const isTop = path === "";
  const [folder, commits] = await Promise.all([
    readFolder(github, name, place),
    optional(
      github.ask(
        `/repos/${name}/commits?per_page=1&sha=${encodeURIComponent(ref)}`,
      ),
    ),
  ]);
  const readmeFile = folder.entries.find(
    (entry) => entry.type === "blob" && README.test(entry.path),
  );
  const [facts, readmeMarkup] = await Promise.all([
    isTop &&
      summary(github, project, commits?.pages ?? null, branches.length || 1),
    readmeFile &&
      optional(
        github.rendered(
          `/repos/${name}/contents/${encodePath(readmeFile.path)}?ref=${encodeURIComponent(ref)}`,
        ),
      ),
  ]);
  const [latest]: readonly (Commit | undefined)[] = JSON.parse(
    commits?.text ?? "[]",
  );

  return drawProjectPage(github, {
    address,
    project,
    tab: "code",
    title: name,
    base: `${placeAddress(project, "blob", ref, path)}/`,
    body: html`${
      isTop &&
      html`<p class="about"><b><bdi>${project.description}</bdi></b> ${website(project.homepage)}</p>
<div class="topics">${(project.topics ?? []).map((topic) => html`<a href="${SITE}/search?q=topic:${topic}">${topic}</a>`)}</div>${facts}`
    }
<div class="actions">${branchMenu(project, place, branches)}${!isTop && crumbs(project, place)}
<span class="space"></span><a class="button" href="${placeAddress(project, "commits", ref, path)}">History</a>${finder(project, ref, folder.files)}${downloadMenu(project, ref)}</div>
${isTop && latest && lastCommit(project, latest)}
<table class="files">${!isTop && html`<tr><td colspan="3">${icon("directory_open_cool-1")} ${link(placeAddress(project, "tree", ref, path.split("/").slice(0, -1).join("/")), "..")}</td></tr>`}${folder.entries.map((entry) => fileRow(project, ref, entry))}</table>
${readmeMarkup && readmeFile && readme(project, { ref, path: readmeFile.path }, readmeMarkup)}`,
  });
};

const PICTURE = /\.(?:png|jpe?g|gif|webp|bmp|ico|svg|avif)$/i;
const RENDERED = /\.(?:md|markdown|rst|adoc)$/i;

const code = (text: string): Html => {
  if (text.includes("\0")) {
    return html`<p class="empty">This file isn't text, so it can't be shown.</p>`;
  }
  const lines = text.slice(0, LONGEST_TEXT).split("\n");
  if (lines.at(-1) === "") lines.pop();
  return html`<table class="code">${lines
    .slice(0, MOST_LINES)
    .map(
      (line, index) =>
        html`<tr><td data-line="${index + 1}"></td><td>${line}</td></tr>`,
    )}</table>${
    lines.length > MOST_LINES &&
    html`<p class="empty">Only the first ${count(MOST_LINES)} of ${count(lines.length)} lines are shown.</p>`
  }`;
};

export const drawFile = async (
  github: GitHub,
  address: string,
  project: Project,
  text: string,
): Promise<HtmlPage> => {
  const name = project.full_name;
  const { branches, ...place } = await findPlace(github, project, text);
  const { ref, path } = place;
  const raw = `${name}/${encodePath(ref)}/${encodePath(path)}`;
  const show = async (): Promise<Html> => {
    if (PICTURE.test(path)) {
      return html`<p class="picture"><img src="https://raw.githubusercontent.com/${raw}" alt=""></p>`;
    }
    const markup =
      RENDERED.test(path) &&
      (await optional(
        github.rendered(
          `/repos/${name}/contents/${encodePath(path)}?ref=${encodeURIComponent(ref)}`,
        ),
      ));
    return markup
      ? readme(project, place, markup)
      : code(await github.file(raw));
  };
  return drawProjectPage(github, {
    address,
    project,
    tab: "code",
    title: path,
    base: placeAddress(project, "blob", ref, path),
    body: html`<div class="actions">${branchMenu(project, place, branches)}${crumbs(project, place)}
<span class="space"></span><a class="button" href="${placeAddress(project, "commits", ref, path)}">History</a></div>${await show()}`,
  });
};

export const drawBranches = async (
  github: GitHub,
  address: string,
  project: Project,
): Promise<HtmlPage> => {
  const branches = await readBranches(github, project.full_name);
  return drawProjectPage(github, {
    address,
    project,
    tab: "code",
    title: "Branches",
    body: html`<h1>Branches</h1><div class="list">${branches.map(
      (name) =>
        html`<div class="row"><div>${icon("tree-1")} ${link(placeAddress(project, "tree", name), name)}</div>${name === project.default_branch && html`<small>Default</small>`}</div>`,
    )}</div>`,
  });
};
