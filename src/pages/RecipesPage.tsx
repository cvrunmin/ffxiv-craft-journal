import { useEffect, useMemo, useState } from "react";

import { loadCraftTypes, loadNotebookDivisions, loadRecipes } from "../data.ts";
import { filterRecipes, iconUrl, LEVEL_RANGES, paginate, sortRecipes } from "../logic.ts";
import type { CraftTypes, NotebookDivision, RecipeSearchItem } from "../types.ts";

const PAGE_SIZES = [10, 20, 50] as const;

export function RecipesPage() {
  const [recipes, setRecipes] = useState<RecipeSearchItem[]>();
  const [craftTypes, setCraftTypes] = useState<CraftTypes>({});
  const [divisions, setDivisions] = useState<NotebookDivision[]>([]);
  const [error, setError] = useState<string>();

  const [query, setQuery] = useState("");
  const [job, setJob] = useState("");
  const [levelRange, setLevelRange] = useState("all");
  const [notebook, setNotebook] = useState("all");
  const [pageSize, setPageSize] = useState<number>(PAGE_SIZES[0]);
  const [page, setPage] = useState(1);

  useEffect(() => {
    loadRecipes()
      .then(setRecipes)
      .catch((cause: unknown) => setError(String(cause)));
    loadCraftTypes()
      .then(setCraftTypes)
      .catch(() => undefined);
    loadNotebookDivisions()
      .then(setDivisions)
      .catch(() => undefined);
  }, []);

  const groupedDivisions = useMemo(() => {
    const groups = new Map<string, NotebookDivision[]>();
    for (const division of divisions) {
      const category = division.category === "" ? "其他" : division.category;
      const group = groups.get(category);
      if (group === undefined) groups.set(category, [division]);
      else group.push(division);
    }
    return [...groups.entries()];
  }, [divisions]);

  const selectedDivisionName = useMemo(
    () => divisions.find((division) => String(division.id) === notebook)?.name,
    [divisions, notebook],
  );

  const filtered = useMemo(
    () =>
      sortRecipes(
        filterRecipes(recipes ?? [], { query, job, levelRange, notebook }),
        selectedDivisionName,
      ),
    [recipes, query, job, levelRange, notebook, selectedDivisionName],
  );
  const pager = useMemo(() => paginate(filtered, page, pageSize), [filtered, page, pageSize]);

  const resetPage = () => setPage(1);

  return (
    <section className="page">
      <div className="toolbar">
        <input
          className="toolbar__search"
          type="search"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            resetPage();
          }}
          placeholder="搜尋物品名稱"
          aria-label="搜尋物品名稱"
        />
        <label className="toolbar__field">
          <span>製作職業</span>
          <select
            value={job}
            onChange={(event) => {
              setJob(event.target.value);
              resetPage();
            }}
          >
            <option value="">全部職業</option>
            {Object.entries(craftTypes).map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className="toolbar__field">
          <span>筆記類型</span>
          <select
            value={notebook}
            onChange={(event) => {
              setNotebook(event.target.value);
              resetPage();
            }}
          >
            <option value="all">全部</option>
            <option value="0">一般</option>
            {groupedDivisions.map(([category, group]) => (
              <optgroup key={category} label={category}>
                {group.map((division) => (
                  <option key={division.id} value={String(division.id)}>
                    {division.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <label className="toolbar__field">
          <span>每頁</span>
          <select
            value={pageSize}
            onChange={(event) => {
              setPageSize(Number(event.target.value));
              resetPage();
            }}
          >
            {PAGE_SIZES.map((size) => (
              <option key={size} value={size}>
                {size} 項
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="filter-group">
        <span className="filter-group__label">等級</span>
        <div className="chips">
          <button
            type="button"
            className={levelRange === "all" ? "chip chip--active" : "chip"}
            onClick={() => {
              setLevelRange("all");
              resetPage();
            }}
          >
            全部
          </button>
          {LEVEL_RANGES.map((range) => (
            <button
              key={range.id}
              type="button"
              className={levelRange === range.id ? "chip chip--active" : "chip"}
              onClick={() => {
                setLevelRange(range.id);
                resetPage();
              }}
            >
              {range.min}–{range.max}
            </button>
          ))}
        </div>
      </div>

      {error !== undefined ? (
        <p className="notice notice--error">資料載入失敗：{error}</p>
      ) : recipes === undefined ? (
        <p className="notice">載入配方資料中…</p>
      ) : filtered.length === 0 ? (
        <p className="notice">找不到符合的配方。</p>
      ) : (
        <>
          <p className="result-count">共 {filtered.length.toLocaleString()} 個配方</p>
          <ul className="result-list">
            {pager.items.map((recipe) => (
              <li key={recipe.id}>
                <a className="result-row" href={`#/craft/sim/${recipe.id}`}>
                  <img
                    className="result-row__icon"
                    src={iconUrl(recipe.icon)}
                    alt=""
                    width={40}
                    height={40}
                    loading="lazy"
                  />
                  <span className="result-row__name">{recipe.name}</span>
                  <span className="result-row__meta">
                    Lv.{recipe.jobLevel}
                    {recipe.stars > 0 ? (
                      <span className="result-row__stars">{"★".repeat(recipe.stars)}</span>
                    ) : null}
                  </span>
                  <span className="result-row__badge">
                    {craftTypes[String(recipe.job)] ?? `職業 ${recipe.job}`}
                  </span>
                </a>
              </li>
            ))}
          </ul>
          <div className="pager">
            <button
              type="button"
              onClick={() => setPage(Math.max(1, pager.page - 1))}
              disabled={pager.page <= 1}
            >
              上一頁
            </button>
            <span className="pager__status">
              第 {pager.page} / {pager.pageCount} 頁
            </span>
            <button
              type="button"
              onClick={() => setPage(Math.min(pager.pageCount, pager.page + 1))}
              disabled={pager.page >= pager.pageCount}
            >
              下一頁
            </button>
          </div>
        </>
      )}
    </section>
  );
}
