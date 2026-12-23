// Runs inside the pages that Internet Explorer draws for GitHub
// (src/apps/explorer/github). The page is sandboxed: it can only ask the
// window around it to open an address.
{
  const DOWNLOAD =
    /^https:\/\/github\.com\/[^/]+\/[^/]+\/(?:archive|releases\/download)\//;
  const base = document.body.dataset.base;
  const visit = (address) => parent.postMessage(address, "*");

  const scrollTo = (name) => {
    const place =
      document.getElementById(`user-content-${name}`) ??
      document.getElementById(name);
    place?.scrollIntoView();
  };

  /** Readmes start addresses inside their project with a slash. */
  const resolve = (href) => {
    const root = /^https:\/\/github\.com\/[^/]+\/[^/]+\/blob\/[^/]+/.exec(base);
    return href.startsWith("/") && !href.startsWith("//") && root
      ? root[0] + href
      : new URL(href, base).href;
  };

  const showMatches = (popup) => {
    const typed = popup.querySelector("input").value.toLowerCase();
    if (popup.dataset.files) {
      const files = JSON.parse(popup.dataset.files);
      const links = files
        .filter((path) => path.toLowerCase().includes(typed))
        .slice(0, 100)
        .map((path) => {
          const link = document.createElement("a");
          link.textContent = path;
          link.href = `${popup.dataset.find}/${path.split("/").map(encodeURIComponent).join("/")}`;
          return link;
        });
      popup.querySelector(".choices").replaceChildren(...links);
      return;
    }
    for (const link of popup.querySelectorAll(".choices a")) {
      link.hidden = !link.textContent.toLowerCase().includes(typed);
    }
  };

  const showList = async (button) => {
    const popup = button.closest(".popup");
    const { list } = button.dataset;
    for (const tab of popup.querySelectorAll("[data-list]")) {
      tab.classList.toggle("chosen", tab === button);
    }
    for (const choices of popup.querySelectorAll("[data-choices]")) {
      choices.hidden = choices.dataset.choices !== list;
    }
    const tags = popup.querySelector('[data-choices="tags"]');
    if (list !== "tags" || tags.childElementCount > 0) return;
    tags.textContent = "Looking for tags...";
    const project = popup.dataset.tags;
    try {
      const response = await fetch(
        `https://api.github.com/repos/${project}/tags?per_page=100`,
      );
      if (!response.ok) throw new Error(String(response.status));
      const links = (await response.json()).map(({ name }) => {
        const link = document.createElement("a");
        link.textContent = name;
        link.href = `https://github.com/${project}/tree/${encodeURIComponent(name)}`;
        return link;
      });
      if (links.length > 0) tags.replaceChildren(...links);
      else tags.textContent = "There are no tags.";
      showMatches(popup);
    } catch {
      tags.textContent = "GitHub doesn't answer right now.";
    }
  };

  const press = (button) => {
    const popup = button.closest(".popup");
    if ("close" in button.dataset) popup.parentElement.open = false;
    if (button.dataset.list) void showList(button);
    if ("copy" in button.dataset) {
      popup.querySelector("input").select();
      button.textContent = document.execCommand("copy") ? "Copied" : "Copy";
    }
    if (button.dataset.ssh) {
      const isSsh = button.textContent === "Use SSH";
      popup.querySelector("input").value = isSsh
        ? button.dataset.ssh
        : button.dataset.https;
      popup.querySelector("h2 span").textContent = isSsh ? "SSH" : "HTTPS";
      button.textContent = isSsh ? "Use HTTPS" : "Use SSH";
    }
  };

  addEventListener("contextmenu", (event) => event.preventDefault());

  addEventListener("click", (event) => {
    // One menu at a time, and none after a click beside it.
    for (const menu of document.querySelectorAll("details.menu[open]")) {
      if (!menu.contains(event.target)) menu.open = false;
    }
    const button = event.target.closest("button");
    if (button) press(button);
    const link = event.target.closest("a[href]");
    if (!link) return;
    const href = link.getAttribute("href");
    if (DOWNLOAD.test(href)) return;
    event.preventDefault();
    if (href.startsWith("#")) scrollTo(decodeURIComponent(href.slice(1)));
    else visit(resolve(href));
  });

  addEventListener("keydown", ({ key }) => {
    if (key !== "Escape") return;
    for (const menu of document.querySelectorAll("details.menu[open]")) {
      menu.open = false;
    }
  });

  for (const menu of document.querySelectorAll("details.menu")) {
    const popup = menu.querySelector(".popup.window");
    if (!popup) continue;
    menu.addEventListener("toggle", () => {
      if (!menu.open) return;
      popup.querySelector("input").focus();
      showMatches(popup);
    });
    popup
      .querySelector("input")
      .addEventListener("input", () => showMatches(popup));
  }

  document.getElementById("search").addEventListener("submit", (event) => {
    event.preventDefault();
    const typed = new FormData(event.target).get("q").trim();
    if (typed) {
      visit(`https://github.com/search?q=${encodeURIComponent(typed)}`);
    }
  });
}
