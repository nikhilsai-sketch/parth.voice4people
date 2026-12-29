import { CATEGORIES } from "../data/mockData";
import { CategoryIcon } from "./Icons";

/**
 * Interactive 5-category grid for Roads, Garbage, Water, Drainage, and Streetlights.
 */
export default function CategoryGrid({
  selectedCategory,
  onSelectCategory,
  language,
  copy,
}) {
  return (
    <section className="card" aria-labelledby="categories-heading">
      <div className="card-header">
        <div>
          <h2 id="categories-heading" className="card-title">
            {copy.categoriesTitle}
          </h2>
          <p className="card-subtitle">{copy.categoriesSubtitle}</p>
        </div>
      </div>

      <div className="category-grid">
        {CATEGORIES.map((category) => {
          const isSelected = selectedCategory === category.id;
          return (
            <button
              key={category.id}
              type="button"
              className={`category-card ${isSelected ? "is-selected" : ""}`}
              aria-pressed={isSelected}
              onClick={() => onSelectCategory(category.id)}
            >
              <span className="cat-icon">
                <CategoryIcon categoryId={category.id} size={24} />
              </span>
              <span className="cat-title">{category.label[language]}</span>
              <span className="cat-desc">{category.shortDesc[language]}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
