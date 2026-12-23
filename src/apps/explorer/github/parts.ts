import type { IconName } from "@/shared/icon-name";
import type { Person, Project, Text } from "./api";
import type { HtmlPage } from "./html";
import { type Html, html } from "./html";

export const SITE = "https://github.com";

export const icon = (name: IconName): Html =>
  html`<img class="icon" src="/icons/${name}.png" width="16" height="16" alt="">`;

/** Parts of an address that may hold any character. */
export const encodePath = (path: string): string =>
  path.split("/").map(encodeURIComponent).join("/");

export const link = (address: string, content: Text | Html): Html =>
  html`<a href="${address}">${content}</a>`;

/** People type their website by hand, often without the first part. */
export const website = (typed: Text): Html | null => {
  const text = typed?.trim();
  if (!text) return null;
  const address = /^https?:\/\//i.test(text) ? text : `https://${text}`;
  return URL.canParse(address) ? link(address, text) : null;
};

export const person = (who: Person | null | undefined, name?: Text): Html =>
  who
    ? html`<img class="face" src="${who.avatar_url}" width="20" height="20" alt=""> <b>${link(`${SITE}/${who.login}`, who.login)}</b>`
    : html`<b>${name ?? "Someone"}</b>`;

const units: readonly (readonly [Intl.RelativeTimeFormatUnit, number])[] = [
  ["year", 31_536_000],
  ["month", 2_592_000],
  ["day", 86_400],
  ["hour", 3600],
  ["minute", 60],
];
const agoFormat = new Intl.RelativeTimeFormat("en-US", { numeric: "auto" });

/** "3 months ago" */
export const ago = (date: Text, now = Date.now()): string => {
  const time = Date.parse(date ?? "");
  if (Number.isNaN(time)) return "";
  const seconds = (now - time) / 1000;
  const unit = units.find(([, length]) => seconds >= length);
  return unit
    ? agoFormat.format(-Math.floor(seconds / unit[1]), unit[0])
    : "just now";
};

const numberFormat = new Intl.NumberFormat("en-US");
export const count = (value: number | undefined): string =>
  numberFormat.format(value ?? 0);

export const sizeText = (bytes: number | undefined): string =>
  bytes === undefined ? "" : `${count(Math.ceil(bytes / 1024))} KB`;

// Colors that GitHub gives to languages (github-linguist, MIT License).
const colors = new Map([
  ["Astro", "#ff5a03"],
  ["Batchfile", "#c1f12e"],
  ["C", "#555555"],
  ["C#", "#178600"],
  ["C++", "#f34b7d"],
  ["CSS", "#663399"],
  ["Dart", "#00b4ab"],
  ["Dockerfile", "#384d54"],
  ["Elixir", "#6e4a7e"],
  ["Go", "#00add8"],
  ["HTML", "#e34c26"],
  ["Haskell", "#5e5086"],
  ["Java", "#b07219"],
  ["JavaScript", "#f1e05a"],
  ["Jupyter Notebook", "#da5b0b"],
  ["Kotlin", "#a97bff"],
  ["Lua", "#000080"],
  ["Makefile", "#427819"],
  ["Objective-C", "#438eff"],
  ["PHP", "#4f5d95"],
  ["Perl", "#0298c3"],
  ["PowerShell", "#012456"],
  ["Python", "#3572a5"],
  ["R", "#198ce7"],
  ["Ruby", "#701516"],
  ["Rust", "#dea584"],
  ["SCSS", "#c6538c"],
  ["Scala", "#c22d40"],
  ["Shell", "#89e051"],
  ["Svelte", "#ff3e00"],
  ["Swift", "#f05138"],
  ["TypeScript", "#3178c6"],
  ["Vue", "#41b883"],
  ["Zig", "#ec915c"],
]);
export const colorOf = (language: string): string =>
  colors.get(language) ?? "#cccccc";

export const languageMark = (language: string): Html =>
  html`<span class="color" style="background:${colorOf(language)}"></span>`;

export const projectRows = (projects: readonly Project[]): Html =>
  html`<div class="list">${projects.map(
    (project) => html`<div class="row project">
<div>${icon("directory_closed-1")} <b>${link(`${SITE}/${project.full_name}`, project.name)}</b>
${project.fork && html`<small>Forked</small>`}
<p><bdi>${project.description}</bdi></p>
<small>${project.language && html`${languageMark(project.language)} ${project.language} &nbsp; `}${count(project.stargazers_count)} stars &nbsp; ${count(project.forks_count)} forks</small></div>
<span class="when">${ago(project.pushed_at)}</span></div>`,
  )}</div>`;

/** Links to the pages before and after this one of a long list. */
export const pager = (address: string, page: number, pages: number): Html => {
  const to = (target: number, label: string) => {
    const url = new URL(address);
    url.searchParams.set("page", String(target));
    return target >= 1 && target <= pages
      ? html`<a class="button" href="${url.href}">${label}</a>`
      : html`<button disabled>${label}</button>`;
  };
  return html`${
    pages > 1 &&
    html`<p class="pager">${to(page - 1, "Previous")} ${to(page + 1, "Next")}</p>`
  }`;
};

const LOGO =
  "M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z";

interface PageOptions {
  readonly address: string;
  readonly title: string;
  readonly body: Html;
  /** Where links without a full address start from. */
  readonly base?: string;
  /** What is in the search field. */
  readonly search?: string;
}

export const drawPage = ({
  address,
  title,
  body,
  base = address,
  search = "",
}: PageOptions): HtmlPage => ({
  address,
  html: html`<!doctype html><html lang="en"><meta charset="utf-8"><title>${title}</title>
<link rel="stylesheet" href="/programs/github/style.css">
<body data-base="${base}">
<header><div class="wide">
<a href="${SITE}/explore" title="Explore GitHub"><svg width="32" height="32" viewBox="0 0 16 16"><path fill="white" d="${LOGO}"/></svg></a>
<form id="search"><input name="q" aria-label="Search GitHub" placeholder="Search GitHub" value="${search}" maxlength="200" autocomplete="off"></form>
<a href="${SITE}/explore">Explore</a>
</div></header>
<main class="wide">${body}</main>
<script src="/programs/github/page.js"></script></body></html>`.markup,
});

export const drawProblem = (address: string, reason: string): HtmlPage =>
  drawPage({
    address,
    title: "GitHub",
    body: html`<div class="panel problem">${icon("msg_warning-2")}
<div><h1>The page cannot be displayed</h1><p>${reason}</p>
<p>To see it on the real GitHub, choose File, New, Tab in Your Browser.</p></div></div>`,
  });
