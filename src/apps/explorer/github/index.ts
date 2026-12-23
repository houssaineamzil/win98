import { GitHub, GitHubError } from "./api";
import type { HtmlPage } from "./html";
import {
  drawCommit,
  drawCommits,
  drawContributors,
  drawIssue,
  drawIssues,
  drawReleases,
} from "./lists";
import { drawProblem } from "./parts";
import { drawProfile, drawSearch } from "./people";
import { drawBranches, drawFile, drawFolder, readProject } from "./project";

const LOGIN = /^[\w-]{1,39}$/;
const PROJECT = /^(?!\.+$)[\w.-]{1,100}$/;
const NOT_HERE = "This part of GitHub can't be shown here.";

const draw = async (
  { href, pathname, searchParams }: URL,
  github: GitHub,
): Promise<HtmlPage> => {
  const [login = "", name, section, ...rest] = pathname
    .split("/")
    .filter(Boolean)
    .map(decodeURIComponent);
  const page = Math.max(1, Math.trunc(Number(searchParams.get("page"))) || 1);
  if (login === "search" || login === "explore") {
    return drawSearch(github, href, searchParams.get("q") ?? "", page);
  }
  if (!LOGIN.test(login)) throw new GitHubError(NOT_HERE);
  if (name === undefined) return drawProfile(github, href, login, page);
  if (!PROJECT.test(name)) throw new GitHubError(NOT_HERE);

  const project = await readProject(github, `${login}/${name}`);
  const [id = ""] = rest;
  const place = rest.join("/");
  const isNumber = /^\d{1,9}$/.test(id);
  switch (section) {
    case undefined:
    case "tree":
      return drawFolder(github, href, project, place);
    case "blob":
      return drawFile(github, href, project, place);
    case "commits":
      return drawCommits(github, href, project, place, page);
    case "commit":
      return drawCommit(github, href, project, id);
    case "branches":
      return drawBranches(github, href, project);
    case "releases":
      return drawReleases(github, href, project, page);
    case "graphs":
      return drawContributors(github, href, project, page);
    case "pulls":
      return drawIssues(github, href, project, "pr", page);
    case "issues":
    case "pull":
      return isNumber
        ? drawIssue(github, href, project, id)
        : drawIssues(github, href, project, "issue", page);
    default:
      throw new GitHubError(NOT_HERE);
  }
};

/**
 * GitHub refuses to be shown inside another page, but shares what's on it, so
 * its pages are drawn here. Gives `null` when the address is another website.
 */
export const findOnGitHub = async (
  address: string,
  signal: AbortSignal,
): Promise<HtmlPage | null> => {
  if (!URL.canParse(address)) return null;
  const url = new URL(address);
  if (!/^(?:www\.)?github\.com$/.test(url.hostname)) return null;
  url.protocol = "https:";
  url.hostname = "github.com";
  try {
    return await draw(url, new GitHub(signal));
  } catch (error) {
    return drawProblem(
      url.href,
      error instanceof GitHubError
        ? error.message
        : "GitHub doesn't answer right now. Please try again later.",
    );
  }
};

export type { HtmlPage };
