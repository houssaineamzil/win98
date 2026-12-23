import { type GitHub, optional, type Profile, type Project } from "./api";
import type { HtmlPage } from "./html";
import { type Html, html, trusted } from "./html";
import {
  ago,
  count,
  drawPage,
  icon,
  pager,
  projectRows,
  SITE,
  website,
} from "./parts";
import { withPictures } from "./tree";

/** Someone's page: who they are, and their projects. */
export const drawProfile = async (
  github: GitHub,
  address: string,
  login: string,
  page: number,
): Promise<HtmlPage> => {
  const [profileAnswer, projectsAnswer] = await Promise.all([
    github.ask(`/users/${login}`),
    github.ask(`/users/${login}/repos?per_page=100&sort=pushed&page=${page}`),
  ]);
  const profile: Profile = JSON.parse(profileAnswer.text);
  const projects: readonly Project[] = JSON.parse(projectsAnswer.text);
  // A project named after its owner holds the text for this page.
  const own = projects.find(({ name }) => name === profile.login);
  const text =
    own && (await optional(github.rendered(`/repos/${own.full_name}/readme`)));
  const facts: readonly (readonly [
    string,
    Html | string | null | undefined,
  ])[] = [
    ["Company", profile.company],
    ["From", profile.location],
    ["Website", website(profile.blog)],
    ["Joined", ago(profile.created_at)],
  ];
  // Their own work before what they copied.
  const sorted = projects.toSorted(
    (a, b) => Number(a.fork ?? false) - Number(b.fork ?? false),
  );
  return drawPage({
    address,
    title: profile.name ?? login,
    base: own ? `${SITE}/${own.full_name}/blob/HEAD/` : address,
    body: html`<div class="profile"><aside class="panel"><img src="${profile.avatar_url}" width="180" height="180" alt="">
<h1><bdi>${profile.name ?? profile.login}</bdi></h1><p>${profile.login}</p><p><bdi>${profile.bio}</bdi></p>
<p>${icon("users-1")} <b>${count(profile.followers)}</b> followers, <b>${count(profile.following)}</b> following</p>
<dl>${facts.map(([label, value]) => value && html`<dt>${label}</dt><dd>${value}</dd>`).filter((fact) => typeof fact === "object" && fact !== null)}</dl></aside>
<div class="work"><nav class="tabs"><a class="chosen" aria-current="page" href="${address}">${icon("directory_closed-1")} Repositories (${count(profile.public_repos)})</a></nav>
<div class="panel sheet">${text && own && html`<div class="readme comment"><h2>${icon("help_book_cool-1")} ${own.full_name}</h2><article>${trusted(withPictures(text, own.full_name, { ref: "HEAD", path: "" }))}</article></div>`}
${projectRows(sorted)}${pager(address, page, projectsAnswer.pages)}</div></div></div>`,
  });
};

export const drawSearch = async (
  github: GitHub,
  address: string,
  typed: string,
  page: number,
): Promise<HtmlPage> => {
  const isExploring = typed.trim() === "";
  const query = new URLSearchParams({
    q: isExploring ? "stars:>50000" : typed,
    per_page: "20",
    page: String(page),
    ...(isExploring && { sort: "stars" }),
  });
  const { text, pages } = await github.ask(`/search/repositories?${query}`);
  const {
    items,
    total_count,
  }: { readonly items: readonly Project[]; readonly total_count: number } =
    JSON.parse(text);
  return drawPage({
    address,
    title: "Search",
    search: typed,
    body: html`<div class="panel sheet"><h1>${icon("search_web-1")} ${isExploring ? "Explore the most popular projects" : html`Projects found: ${count(total_count)}`}</h1>
${projectRows(items.map((project) => ({ ...project, name: project.full_name })))}${pager(address, page, pages)}</div>`,
  });
};
