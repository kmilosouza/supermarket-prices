import { CloseIcon, SearchIcon } from "./icons";

interface Props {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  loading: boolean;
  size?: "lg" | "sm";
  autoFocus?: boolean;
}

export function SearchForm({ value, onChange, onSubmit, loading, size = "sm", autoFocus }: Props) {
  const lg = size === "lg";
  const canSubmit = value.trim().length >= 2 && !loading;
  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        if (canSubmit) onSubmit();
      }}
      className={`flex w-full items-center gap-2 rounded-full border border-stone-200 bg-white shadow-sm transition focus-within:border-emerald-500 focus-within:ring-4 focus-within:ring-emerald-500/15 dark:border-stone-700 dark:bg-stone-900 ${
        lg ? "p-2 pl-5" : "p-1 pl-4"
      }`}
    >
      <SearchIcon className={`shrink-0 text-stone-400 ${lg ? "h-5 w-5" : "h-4 w-4"}`} />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Procure um produto: leite, azeite, arroz…"
        aria-label="Produto a pesquisar"
        autoFocus={autoFocus}
        className={`min-w-0 flex-1 bg-transparent text-stone-900 outline-none placeholder:text-stone-400 dark:text-stone-100 ${
          lg ? "py-2 text-lg" : "py-1.5 text-sm"
        }`}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Limpar pesquisa"
          className="rounded-full p-1.5 text-stone-400 transition hover:bg-stone-100 hover:text-stone-700 dark:hover:bg-stone-800 dark:hover:text-stone-200"
        >
          <CloseIcon className="h-4 w-4" />
        </button>
      )}
      <button
        type="submit"
        disabled={!canSubmit}
        className={`shrink-0 rounded-full bg-emerald-600 font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-40 ${
          lg ? "px-6 py-3 text-base" : "px-4 py-1.5 text-sm"
        }`}
      >
        {loading ? "A pesquisar…" : "Pesquisar"}
      </button>
    </form>
  );
}
