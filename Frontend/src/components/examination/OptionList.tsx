import { memo } from "react";
import { Check } from "lucide-react";
import type { OptionKey } from "@/types/api";
import { cn } from "@/utils/cn";

export interface OptionItem {
  key: OptionKey;
  text: string;
}

/**
 * Accessible single-choice list (radiogroup). Used by the live attempt and by
 * the admin question preview so both render identically.
 * Text is rendered as plain React text nodes — never as HTML.
 */
export const OptionList = memo(function OptionList({ name, options, selected, onSelect, disabled, highlight }: { name: string; options: OptionItem[]; selected: OptionKey | null; onSelect?: (key: OptionKey) => void; disabled?: boolean; highlight?: OptionKey | null }) {
  return (
    <div role="radiogroup" aria-label="Answer options" className="grid gap-2.5">
      {options.map((opt) => {
        const isSelected = selected === opt.key;
        const isHighlighted = highlight === opt.key;
        return (
          <label
            key={opt.key}
            className={cn(
              "group relative flex min-h-[52px] items-start gap-3.5 rounded-lg border bg-surface px-4 py-3.5 text-[15px] leading-relaxed transition-[border-color,background-color,box-shadow] duration-100",
              disabled ? "cursor-default" : "cursor-pointer hover:border-line-strong hover:bg-canvas",
              isSelected && "border-brand bg-brand-soft/70 shadow-[0_0_0_1px_var(--color-brand)] hover:border-brand hover:bg-brand-soft/70",
              isHighlighted && !isSelected && "border-green-300 bg-success-soft",
              !isSelected && !isHighlighted && "border-line",
            )}
          >
            <input
              type="radio"
              name={name}
              value={opt.key}
              aria-label={`Option ${opt.key}: ${opt.text}`}
              checked={isSelected}
              disabled={disabled}
              onChange={() => onSelect?.(opt.key)}
              className="peer sr-only"
            />
            <span
              aria-hidden
              className={cn(
                "mt-px flex size-7 shrink-0 items-center justify-center rounded-md border text-[13px] font-semibold transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-brand peer-focus-visible:ring-offset-2",
                isSelected ? "border-brand bg-brand text-white" : isHighlighted ? "border-green-600 bg-success text-white" : "border-line-strong bg-surface text-muted group-hover:text-ink",
              )}
            >
              {isSelected || isHighlighted ? <Check className="size-3.5" strokeWidth={3} /> : opt.key}
            </span>
            <span className="min-w-0 flex-1 whitespace-pre-wrap break-words text-ink">
              <span className="sr-only">Option {opt.key}: </span>
              {opt.text || <span className="italic text-subtle">Empty option</span>}
            </span>
          </label>
        );
      })}
    </div>
  );
});
