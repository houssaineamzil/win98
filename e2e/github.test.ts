import type { Page } from "@playwright/test";
import { type Desktop, expect, test } from "./desktop";

const HOME = "https://github.com/houssaineamzil";
const person = { login: "houssaineamzil", name: "Someone", public_repos: 1 };
const project = {
  name: "win98",
  full_name: "houssaineamzil/win98",
  description: "<img src=x onerror=alert(1)>",
  default_branch: "main",
  stargazers_count: 2,
  open_issues_count: 3,
  pushed_at: "2026-12-23T14:25:16Z",
};
const commit = {
  sha: "1d76ca8ef617",
  commit: {
    message: "feat: add Solitaire\n\nWith cards.",
    author: { name: "Someone", date: "2026-12-20T00:00:00Z" },
  },
  files: [
    { filename: "a.ts", status: "modified", patch: "@@ -1 +1 @@\n-old\n+new" },
  ],
};
const issue = {
  number: 7,
  title: "It crashes",
  state: "open",
  user: person,
  comments: 1,
  body_html: "<p>Every time.</p>",
};

const answers: readonly (readonly [RegExp, object | string])[] = [
  [/\/search\/repositories/, { total_count: 1, items: [project] }],
  [/\/search\/issues/, { total_count: 1, items: [issue] }],
  [/\/contents\/|\/readme/, '<p>Read me</p><a href="docs/a.md">More</a>'],
  [
    /\/git\/trees\//,
    {
      tree: [
        { path: "src", type: "tree" },
        { path: "src/main.ts", type: "blob", size: 10 },
        { path: "README.md", type: "blob", size: 2000 },
      ],
    },
  ],
  [/\/languages/, { TypeScript: 75, CSS: 25 }],
  [/\/branches/, [{ name: "main" }, { name: "release/1.0" }]],
  [/\/tags/, [{ name: "v1.0" }]],
  [/\/commits\/\w/, commit],
  [/\/commits/, [commit]],
  [/\/releases|\/contributors/, []],
  [/\/issues\/7\/comments/, [{ ...issue, body_html: "<p>Same here.</p>" }]],
  [/\/issues\/7/, issue],
  [/\/users\/[^/]+\/repos/, [project]],
  [/\/users\//, person],
  [/\/repos\//, project],
];

const open = async (desktop: Desktop, page: Page) => {
  await page.route("https://api.github.com/**", (route) => {
    const url = route.request().url();
    const answer = answers.find(([pattern]) => pattern.test(url))?.[1] ?? {};
    return route.fulfill({
      headers: { "access-control-allow-origin": "*" },
      body: typeof answer === "string" ? answer : JSON.stringify(answer),
    });
  });
  await page.route("https://raw.githubusercontent.com/**", (route) =>
    route.fulfill({
      headers: { "access-control-allow-origin": "*" },
      body: "const a = '<b>';\n",
    }),
  );
  await desktop.start("Favorites", "My Github");
  const browser = desktop.window(/github/);
  await browser.getByRole("button", { name: "Maximize" }).click();
  const view = browser.frameLocator("iframe");
  const address = browser.getByRole("textbox", { name: "Address" });
  const visit = async (path: string) => {
    await address.fill(HOME + path);
    await address.press("Enter");
  };
  await expect(view.getByRole("heading", { name: "Someone" })).toBeVisible();
  return { browser, view, address, visit };
};

test("a profile and its projects open inside the desktop", async ({
  desktop,
  page,
}) => {
  const { browser, view, address } = await open(desktop, page);
  await expect(address).toHaveValue(HOME);
  // What people typed on GitHub stays text.
  await expect(view.getByText("<img src=x")).toBeVisible();

  await view.getByRole("link", { name: "win98" }).click();
  await expect(address).toHaveValue(`${HOME}/win98`);
  await expect(view.getByText("Read me")).toBeVisible();
  await expect(view.getByText("75.0%")).toBeVisible();
  await expect(view.getByText("0 releases")).toBeVisible();
  await expect(view.getByText("Issues (2)")).toBeVisible();

  await view.getByRole("link", { name: "src" }).click();
  await view.getByRole("link", { name: "main.ts" }).click();
  await expect(address).toHaveValue(`${HOME}/win98/blob/main/src/main.ts`);
  await expect(view.getByText("const a = '<b>';")).toBeVisible();
  await browser.getByRole("button", { name: "Back", exact: true }).click();
  await expect(address).toHaveValue(`${HOME}/win98/tree/main/src`);
  expect(page.context().pages()).toHaveLength(1);
});

test("switches branches, finds files and offers the address to clone", async ({
  desktop,
  page,
}) => {
  const { view, address, visit } = await open(desktop, page);
  await visit("/win98");
  await view.getByText("Branch:").click();
  await view.getByPlaceholder("Filter...").fill("rel");
  await expect(view.getByRole("link", { name: "main" })).toBeHidden();
  await view.getByRole("button", { name: "Tags" }).click();
  await view.getByPlaceholder("Filter...").fill("");
  await expect(view.getByRole("link", { name: "v1.0" })).toBeVisible();
  await view.getByRole("button", { name: "Branches" }).click();
  await view.getByRole("link", { name: "release/1.0" }).click();
  await expect(address).toHaveValue(`${HOME}/win98/tree/release/1.0`);

  await view.getByText("Clone or download").click();
  await view.getByRole("button", { name: "Use SSH" }).click();
  await expect(view.getByLabel("Address")).toHaveValue(
    "git@github.com:houssaineamzil/win98.git",
  );
  await view.getByRole("button", { name: "Copy" }).click();
  await expect(view.getByRole("button", { name: "Copied" })).toBeVisible();

  await view.getByText("Find file").first().click();
  await view.getByPlaceholder("Type a name...").fill("MAIN");
  await view.getByRole("link", { name: "src/main.ts" }).click();
  await expect(address).toHaveValue(
    `${HOME}/win98/blob/release/1.0/src/main.ts`,
  );
});

test("Download ZIP saves the project", async ({ context, desktop, page }) => {
  await context.route("https://github.com/**/*.zip", (route) =>
    route.fulfill({
      headers: { "content-disposition": "attachment; filename=win98.zip" },
      body: "zip",
    }),
  );
  const { view, visit } = await open(desktop, page);
  await visit("/win98");
  await view.getByText("Clone or download").click();
  const download = page.waitForEvent("download");
  await view.getByRole("link", { name: "Download ZIP" }).click();
  expect((await download).url()).toBe(`${HOME}/win98/archive/main.zip`);
});

test("shows issues, commits and search", async ({ desktop, page }) => {
  const { view, address, visit } = await open(desktop, page);
  await visit("/win98");
  await view.getByRole("link", { name: "Issues" }).click();
  await view.getByRole("link", { name: "It crashes" }).click();
  await expect(view.getByText("Every time.")).toBeVisible();
  await expect(view.getByText("Same here.")).toBeVisible();

  await visit("/win98/commits");
  await view.getByRole("link", { name: "feat: add Solitaire" }).click();
  await expect(view.getByText("With cards.")).toBeVisible();
  await expect(view.getByText("+new")).toBeVisible();

  await view.getByLabel("Search GitHub").fill("windows 98");
  await view.getByLabel("Search GitHub").press("Enter");
  await expect(address).toHaveValue("https://github.com/search?q=windows%2098");
  await expect(view.getByText("Projects found: 1")).toBeVisible();

  await visit("/win98/wiki");
  await expect(view.getByText("can't be shown here")).toBeVisible();
});
