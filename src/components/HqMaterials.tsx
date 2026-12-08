import { iconUrl } from "../logic.ts";
import type { SimIngredient, SimIngredientItem } from "../types.ts";

interface HqMaterialsProps {
  readonly ingredients: readonly SimIngredient[];
  readonly items: Readonly<Record<string, SimIngredientItem>>;
  readonly amounts: readonly number[];
  readonly initialQuality: number;
  readonly maxQuality: number;
  readonly materialFactor: number;
  readonly onChange: (amounts: number[]) => void;
  readonly onOpenMaterial: (item: SimIngredientItem & { readonly id: number }) => void;
}

export function HqMaterials({
  ingredients,
  items,
  amounts,
  initialQuality,
  maxQuality,
  materialFactor,
  onChange,
  onOpenMaterial,
}: HqMaterialsProps) {
  const rows = ingredients
    .map((ingredient, index) => ({ ingredient, item: items[String(ingredient.item)], index }))
    .filter((row) => row.item !== undefined);
  const crystals = rows.filter((row) => row.item?.isCrystal === true);
  const materials = rows.filter((row) => row.item?.isCrystal !== true);
  const hasHqMaterial = materials.some((row) => row.item?.canHq === true);
  const canAllocate = hasHqMaterial && materialFactor > 0;

  const setAll = (hq: boolean) => {
    onChange(
      ingredients.map((ingredient) => {
        const item = items[String(ingredient.item)];
        return hq && item?.canHq === true && item.isCrystal !== true
          ? ingredient.amount
          : 0;
      }),
    );
  };

  const setHq = (index: number, value: number) => {
    const ingredient = ingredients[index];
    if (ingredient === undefined) return;
    const clamped = Math.min(ingredient.amount, Math.max(0, Math.round(value)));
    const copy = [...amounts];
    while (copy.length < ingredients.length) copy.push(0);
    copy[index] = clamped;
    onChange(copy);
  };

  return (
    <section className="sim-panel hq-materials">
      <div className="sim-state-head">
        <h3>材料</h3>
        <span className="sim-muted">
          初始品質 {initialQuality.toLocaleString()} / {maxQuality.toLocaleString()}
        </span>
      </div>

      {rows.length === 0 ? (
        <p className="sim-muted">此配方沒有材料資料。</p>
      ) : (
        <>
          {crystals.length > 0 ? (
            <div className="hq-materials__crystals" aria-label="碎晶、水晶、晶簇">
              {crystals.map(({ ingredient, item, index }) => {
                if (item === undefined) return null;
                return (
                  <button
                    type="button"
                    className="hq-crystal hq-crystal--button"
                    key={`${ingredient.item}-${index}`}
                    title={`${item.name} 的來源`}
                    onClick={() => onOpenMaterial({ ...item, id: ingredient.item })}
                  >
                    <img src={iconUrl(item.icon)} alt="" width={26} height={26} loading="lazy" />
                    <span>×{ingredient.amount}</span>
                  </button>
                );
              })}
            </div>
          ) : null}

          {materials.length > 0 ? (
            <>
              <div className="hq-materials__table-head">
                <span>素材</span>
                <button
                  type="button"
                  className="hq-materials__header-button"
                  disabled={!canAllocate}
                  onClick={() => setAll(false)}
                  title="全部改為普通"
                >
                  普通
                </button>
                <button
                  type="button"
                  className="hq-materials__header-button"
                  disabled={!canAllocate}
                  onClick={() => setAll(true)}
                  title="全部改為優質"
                >
                  優質
                </button>
              </div>
              <ul className="hq-materials__list">
                {materials.map(({ ingredient, item, index }) => {
                  if (item === undefined) return null;
                  const value = Math.min(ingredient.amount, Math.max(0, amounts[index] ?? 0));
                  const normal = ingredient.amount - value;
                  return (
                    <li key={`${ingredient.item}-${index}`}>
                      <button
                        type="button"
                        className="hq-materials__name hq-materials__name--button"
                        title={`${item.name} 的來源`}
                        onClick={() => onOpenMaterial({ ...item, id: ingredient.item })}
                      >
                        <img src={iconUrl(item.icon)} alt="" width={24} height={24} loading="lazy" />
                        <span>
                          {item.name} <span className="sim-muted">×{ingredient.amount}</span>
                        </span>
                      </button>
                      {item.canHq ? (
                        <span className="hq-materials__quality">
                          <button
                            type="button"
                            className="hq-materials__quality-button"
                            onClick={() => setHq(index, value - 1)}
                            title="普通 +1"
                          >
                            普通 {normal}
                          </button>
                          <button
                            type="button"
                            className="hq-materials__quality-button"
                            onClick={() => setHq(index, value + 1)}
                            title="優質 +1"
                          >
                            優質 {value}
                          </button>
                        </span>
                      ) : (
                        <span className="hq-materials__quality hq-materials__quality--single">
                          普通 {normal}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </>
          ) : null}

          {!canAllocate ? (
            <p className="sim-muted">此配方沒有可分配優質的材料。</p>
          ) : null}
        </>
      )}
    </section>
  );
}
