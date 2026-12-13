import { type ChangeEvent, type FormEvent, useState } from "react";
import { SelectField } from "../components/SelectField";
import { TextField } from "../components/TextField";
import { EMPTY_FILTER_VALUES, type FilterFormValues } from "../lib/filters";
import { EVENT_CATEGORIES } from "../types";
import { CATEGORY_LABELS } from "./categories";

export interface SearchFiltersProps {
  onSearch(values: FilterFormValues): void;
  onClear(): void;
}

type TextFilter = Exclude<keyof FilterFormValues, "category">;

export function SearchFilters({ onSearch, onClear }: SearchFiltersProps) {
  const [values, setValues] = useState<FilterFormValues>(EMPTY_FILTER_VALUES);

  const bind = (field: TextFilter) => ({
    value: values[field],
    onChange: (event: ChangeEvent<HTMLInputElement>) =>
      setValues((current) => ({ ...current, [field]: event.target.value })),
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSearch({ ...values });
  }

  function handleClear() {
    setValues(EMPTY_FILTER_VALUES);
    onClear();
  }

  return (
    // noValidate: the server's message (shown in an alert) is the one consistent message.
    <form role="search" aria-label="Search events" noValidate onSubmit={handleSubmit} className="card">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <TextField label="Name" placeholder="e.g. jazz" {...bind("name")} />
        <TextField label="Venue" placeholder="e.g. arena" {...bind("venue")} />
        <SelectField
          label="Category"
          value={values.category}
          onChange={(event) =>
            setValues((current) => ({
              ...current,
              category: event.target.value as FilterFormValues["category"],
            }))
          }
        >
          <option value="">All categories</option>
          {EVENT_CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {CATEGORY_LABELS[category]}
            </option>
          ))}
        </SelectField>
        <TextField label="From" type="date" {...bind("fromDate")} />
        <TextField label="To" type="date" {...bind("toDate")} />
        <TextField label="Min price" type="number" min={0} step="0.01" inputMode="decimal" {...bind("minPrice")} />
        <TextField label="Max price" type="number" min={0} step="0.01" inputMode="decimal" {...bind("maxPrice")} />
        <div className="flex items-end gap-2">
          <button type="submit" className="btn-primary flex-1">
            Search
          </button>
          <button type="button" className="btn-secondary flex-1 whitespace-nowrap" onClick={handleClear}>
            Clear filters
          </button>
        </div>
      </div>
    </form>
  );
}