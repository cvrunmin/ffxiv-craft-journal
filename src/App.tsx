import { useEffect, useState } from "react";

import { GatheringAlarmHost } from "./components/GatheringAlarmHost.tsx";
import { GatheringPage } from "./pages/GatheringPage.tsx";
import { GearPage } from "./pages/GearPage.tsx";
import { RecipesPage } from "./pages/RecipesPage.tsx";
import { SimPage } from "./pages/SimPage.tsx";
import { WksPage } from "./pages/WksPage.tsx";

type Tab = "craft" | "gathering" | "toys";
type View = "recipes" | "gear" | "sim" | "wks" | "gathering-search" | "gathering-list";

interface Route {
  readonly tab: Tab;
  readonly view: View;
}

function parseHash(): Route {
  const hash = window.location.hash.replace(/^#\/?/, "");
  const [path = ""] = hash.split("?");
  const [first, second] = path.split("/");
  if (first === "gathering") {
    return {
      tab: "gathering",
      view: second === "list" ? "gathering-list" : "gathering-search",
    };
  }
  if (first === "toys") return { tab: "toys", view: "recipes" };
  // `#/wks` and `#/recipes` are the old URLs, kept as aliases.
  if (first === "wks" || second === "wks") return { tab: "craft", view: "wks" };
  if (first === "gear" || second === "gear") return { tab: "craft", view: "gear" };
  if (first === "sim" || second === "sim") return { tab: "craft", view: "sim" };
  return { tab: "craft", view: "recipes" };
}

function tabClass(active: boolean): string {
  return active ? "navbar__tab navbar__tab--active" : "navbar__tab";
}

function Placeholder({ title }: { title: string }) {
  return (
    <section className="page">
      <p className="notice">{title} 尚未實作。</p>
    </section>
  );
}

export function App() {
  const [route, setRoute] = useState<Route>(parseHash);

  useEffect(() => {
    const onChange = () => setRoute(parseHash());
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);

  return (
    <div className={route.view === "sim" ? "app app--wide" : "app"}>
      <header className="navbar">
        <a className="navbar__brand" href="#/craft/recipes">
          <span className="navbar__logo" aria-hidden="true" />
          <span className="navbar__name">白巧拿鐵生產日記</span>
        </a>
        <nav className="navbar__tabs">
          <a className={tabClass(route.tab === "craft")} href="#/craft/recipes">
            製作筆記
          </a>
          <a className={tabClass(route.tab === "gathering")} href="#/gathering">
            採集筆記
          </a>
          <a className={tabClass(route.tab === "toys")} href="#/toys">
            玩具箱
          </a>
        </nav>
      </header>

      {route.tab === "craft" ? (
        <nav className="subtabs">
          <a
            className={
              route.view === "recipes" ? "subtab subtab--active" : "subtab"
            }
            href="#/craft/recipes"
          >
            配方搜尋
          </a>
          <a
            className={route.view === "gear" ? "subtab subtab--active" : "subtab"}
            href="#/craft/gear"
          >
            配裝器
          </a>
          <a className={route.view === "wks" ? "subtab subtab--active" : "subtab"} href="#/craft/wks">
            宇宙探索
          </a>
        </nav>
      ) : null}

      {route.tab === "gathering" ? (
        <nav className="subtabs">
          <a
            className={
              route.view === "gathering-search"
                ? "subtab subtab--active"
                : "subtab"
            }
            href="#/gathering/search"
          >
            素材搜尋
          </a>
          <a
            className={
              route.view === "gathering-list" ? "subtab subtab--active" : "subtab"
            }
            href="#/gathering/list"
          >
            採集清單
          </a>
        </nav>
      ) : null}

      <main className="app__main">
        <GatheringAlarmHost />
        {route.tab === "gathering" ? (
          <GatheringPage
            key={window.location.hash}
            view={route.view === "gathering-list" ? "list" : "search"}
          />
        ) : route.tab === "toys" ? (
          <Placeholder title="玩具箱" />
        ) : route.view === "wks" ? (
          <WksPage />
        ) : route.view === "gear" ? (
          <GearPage />
        ) : route.view === "sim" ? (
          <SimPage key={window.location.hash} />
        ) : (
          <RecipesPage />
        )}
      </main>
    </div>
  );
}
