import { CARD_COLORS } from '../appearance.js';

/** The cover colour: «none» and the palette. */
export default function CardColorField({ value, onChange, readOnly = false }) {
  if (readOnly) {
    const chosen = CARD_COLORS.find((c) => c.id === value);
    return chosen
      ? (
        <p className="card-color-readonly">
          <span className="color-swatch color-swatch-on" style={{ background: chosen.value }} aria-hidden="true" />
          {chosen.name}
        </p>
      )
      : <p className="muted card-tab-empty">Без цвета.</p>;
  }
  return (
    <div className="field">
      <div className="color-swatches" role="radiogroup" aria-label="Цвет карточки">
        <button type="button" role="radio" aria-checked={!value} title="Без цвета" aria-label="Без цвета"
          className={`color-swatch color-swatch-none ${!value ? 'color-swatch-on' : ''}`} onClick={() => onChange(null)} />
        {CARD_COLORS.map((c) => (
          <button key={c.id} type="button" role="radio" aria-checked={value === c.id} title={c.name} aria-label={c.name}
            className={`color-swatch ${value === c.id ? 'color-swatch-on' : ''}`} style={{ background: c.value }}
            onClick={() => onChange(c.id)} />
        ))}
      </div>
    </div>
  );
}