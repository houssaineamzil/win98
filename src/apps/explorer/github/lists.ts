import type { Commit, GitHub, Issue, Person, Project, Release } from "./api";
import type { HtmlPage } from "./html";
import { type Html, html, trusted } from "./html";
import { ago, count, icon, link, pager, person, SITE, sizeText } from "./parts";
import { drawProjectPage, findPlace, firstLine } from "./project";

const PER_PAGE = 30;
const LONGEST_PATCH = 100_000;

const nothing = html`<p class="empty">There is nothing here.</p>`;

export const drawCommits = async (
  github: GitHub,
  address: string,
  project: Project,
  text: string,
  page: number,
): Promise<HtmlPage> => {
  const { ref, path } = await findPlace(github, project, text);
  const query = new URLSearchParams({
    sha: ref,
    path,
    per_page: String(PER_PAGE),
    page: String(page),
  });
  const answer = await github.ask(
    `/repos/${project.full_name}/commits?${query}`,
  );
  const commits: readonly Commit[] = JSON.parse(answer.text);
  return drawProjectPage(github, {
    address,
    project,
    tab: "code",
    title: "Commits",
    body: html`<h1>Commits on ${ref}${path && html`: ${path}`}</h1>
<div class="list">${commits.map(
      ({ sha, author, commit }) =>
        html`<div class="row"><div><b>${link(`${SITE}/${project.full_name}/commit/${sha}`, firstLine(commit.message))}</b><p>${person(author, commit.author?.name)}</p></div>
<span class="when"><code>${sha.slice(0, 7)}</code> ${ago(commit.author?.date)}</span></div>`,
    )}</div>${pager(address, page, answer.pages)}`,
  });
};

const patchLine = (line: string): Html => {
  const kinds = new Map([
    ["+", "added"],
    ["-", "removed"],
    ["@", "place"],
  ]);
  return html`<div class="${kinds.get(line.charAt(0))}">${line || " "}</div>`;
};

export const drawCommit = async (
  github: GitHub,
  address: string,
  project: Project,
  sha: string,
): Promise<HtmlPage> => {
  const {
    commit,
    author,
    files = [],
  }: Commit = JSON.parse(
    (
      await github.ask(
        `/repos/${project.full_name}/commits/${encodeURIComponent(sha)}`,
      )
    ).text,
  );
  const title = firstLine(commit.message);
  return drawProjectPage(github, {
    address,
    project,
    tab: "code",
    title,
    body: html`<h1>${title}</h1><pre class="plain">${commit.message.slice(title.length).trim()}</pre>
<fieldset><legend>Commit</legend>${person(author, commit.author?.name)} <span class="message"></span><span class="when"><code>${sha.slice(0, 7)}</code> ${ago(commit.author?.date)}</span></fieldset>
${files.map(
  (
    file,
  ) => html`<div class="patch"><h2>${icon("notepad_file-1")} ${file.filename} <small>${file.status}, +${count(file.additions)} -${count(file.deletions)}</small></h2>
${file.patch ? html`<pre>${file.patch.slice(0, LONGEST_PATCH).split("\n").map(patchLine)}</pre>` : html`<p class="empty">No text to show.</p>`}</div>`,
)}`,
  });
};

export const drawIssues = async (
  github: GitHub,
  address: string,
  project: Project,
  kind: "issue" | "pr",
  page: number,
): Promise<HtmlPage> => {
  const isClosed = new URL(address).searchParams.get("state") === "closed";
  const state = isClosed ? "closed" : "open";
  const answer = await github.ask(
    `/search/issues?q=repo:${project.full_name}+type:${kind}+state:${state}&sort=created&per_page=${PER_PAGE}&page=${page}`,
  );
  const { items }: { readonly items: readonly Issue[] } = JSON.parse(
    answer.text,
  );
  const tab = kind === "pr" ? "pulls" : "issues";
  const home = `${SITE}/${project.full_name}`;
  const toggle = (label: string, isChosen: boolean, query: string) =>
    html`<a class="button${isChosen && html` chosen`}" href="${home}/${tab}${query}">${label}</a>`;
  return drawProjectPage(github, {
    address,
    project,
    tab,
    title: kind === "pr" ? "Pull requests" : "Issues",
    body: html`<div class="actions">${toggle("Open", !isClosed, "")}${toggle("Closed", isClosed, "?state=closed")}</div>
${
  items.length === 0
    ? nothing
    : html`<div class="list">${items.map(
        ({ number, title, user, created_at, comments, labels }) =>
          html`<div class="row"><div>${icon(isClosed ? "check-1" : "msg_warning-2")} <b>${link(`${home}/${kind === "pr" ? "pull" : "issues"}/${number}`, title)}</b> ${(labels ?? []).map(({ name }) => html`<span class="label">${name}</span> `)}
<p><small>#${number} opened ${ago(created_at)} by ${user?.login}</small></p></div><span class="when">${count(comments)} comments</span></div>`,
      )}</div>`
}${pager(address, page, answer.pages)}`,
  });
};

const comment = ({
  user,
  created_at,
  body_html,
}: Pick<Issue, "user" | "created_at" | "body_html">): Html =>
  html`<div class="readme comment"><h2>${person(user)} <small>${ago(created_at)}</small></h2><article>${body_html ? trusted(body_html) : "No description."}</article></div>`;

export const drawIssue = async (
  github: GitHub,
  address: string,
  project: Project,
  number: string,
): Promise<HtmlPage> => {
  const path = `/repos/${project.full_name}/issues/${number}`;
  const [issueAnswer, commentsAnswer] = await Promise.all([
    github.ask(path, true),
    github.ask(`${path}/comments?per_page=100`, true),
  ]);
  const issue: Issue = JSON.parse(issueAnswer.text);
  const comments: readonly Issue[] = JSON.parse(commentsAnswer.text);
  return drawProjectPage(github, {
    address,
    project,
    tab: address.includes("/pull/") ? "pulls" : "issues",
    title: issue.title,
    body: html`<h1>${issue.title} <small>#${issue.number}</small></h1><p><span class="label">${issue.state}</span></p>${comment(issue)}${comments.map(comment)}`,
  });
};

export const drawReleases = async (
  github: GitHub,
  address: string,
  project: Project,
  page: number,
): Promise<HtmlPage> => {
  const answer = await github.ask(
    `/repos/${project.full_name}/releases?per_page=10&page=${page}`,
    true,
  );
  const releases: readonly Release[] = JSON.parse(answer.text);
  return drawProjectPage(github, {
    address,
    project,
    tab: "code",
    title: "Releases",
    body: html`<h1>Releases</h1>${releases.length === 0 && nothing}${releases.map(
      ({ name, tag_name, published_at, body_html, assets }) =>
        html`<div class="readme comment"><h2>${icon("installer_generic_old-1")} ${name || tag_name} <small>${tag_name}, ${ago(published_at)}</small></h2><article>${body_html ? trusted(body_html) : null}
<ul>${(assets ?? []).map((asset) => html`<li>${link(asset.browser_download_url, asset.name)} <small>${sizeText(asset.size)}</small></li>`)}</ul></article></div>`,
    )}${pager(address, page, answer.pages)}`,
  });
};

export const drawContributors = async (
  github: GitHub,
  address: string,
  project: Project,
  page: number,
): Promise<HtmlPage> => {
  const answer = await github.ask(
    `/repos/${project.full_name}/contributors?per_page=${PER_PAGE}&page=${page}`,
  );
  const people: readonly (Person & { readonly contributions?: number })[] =
    JSON.parse(answer.text);
  return drawProjectPage(github, {
    address,
    project,
    tab: "code",
    title: "Contributors",
    body: html`<h1>Contributors</h1><div class="list">${people.map(
      (who) =>
        html`<div class="row"><div>${person(who)}</div><span class="when">${count(who.contributions)} commits</span></div>`,
    )}</div>${pager(address, page, answer.pages)}`,
  });
};
