<script lang="ts">
  // A calendar to pick a moment's date at the precision it is remembered with: a day, a month
  // or a year (plan: dates keep the precision Sarah remembers). It is Ark UI's date picker
  // (https://ark-ui.com/docs/components/date-picker), shown in place rather than as a popup,
  // so it sits on the slip like a printed calendar. Its look comes from the --form-* tokens,
  // which a form can set to match its paper.
  import { DatePicker, type DateValue, parseDate } from '@ark-ui/svelte/date-picker'
  import type { DatePrecision } from '../../../../src/services/dates.ts'
  import { toFullDate, trimDate } from '../../lib/moment-form.ts'

  interface Props {
    /** 'YYYY', 'YYYY-MM' or 'YYYY-MM-DD', matching `precision`. */
    value: string
    precision: DatePrecision
    /** The earliest and latest days that can be picked, 'YYYY-MM-DD'. */
    min: string
    max: string
    label: string
    onchange: (value: string) => void
  }

  let { value, precision, min, max, label, onchange }: Props = $props()

  const MONTH_COLUMNS = 4
  const YEAR_COLUMNS = 4

  let root: HTMLElement | undefined = $state()

  const picked = $derived(value ? [parseDate(toFullDate(value))] : [])

  function pick(details: { value: DateValue[] }) {
    const [day] = details.value
    // Picking the chosen day again unpicks it; the date stays as it was instead.
    if (!day) return
    onchange(trimDate(day.toString(), precision))
  }

  /** Moves focus to the picked day, month or year, or the first one that can be picked. */
  export function focus() {
    const cells = root?.querySelectorAll<HTMLElement>('[data-part="table-cell-trigger"]:not([data-disabled])')
    const chosen = root?.querySelector<HTMLElement>('[data-part="table-cell-trigger"][data-selected]')
    ;(chosen ?? cells?.[0])?.focus()
  }
</script>

{#snippet viewControl()}
  <DatePicker.ViewControl class="view-control">
    <DatePicker.PrevTrigger class="step" aria-label="Back">‹</DatePicker.PrevTrigger>
    <DatePicker.ViewTrigger class="range"><DatePicker.RangeText /></DatePicker.ViewTrigger>
    <DatePicker.NextTrigger class="step" aria-label="On">›</DatePicker.NextTrigger>
  </DatePicker.ViewControl>
{/snippet}

<div class="calendar" bind:this={root} role="group" aria-label={label}>
  {#key precision}
    <DatePicker.Root
      inline
      value={picked}
      onValueChange={pick}
      min={parseDate(min)}
      max={parseDate(max)}
      defaultView={precision}
      minView={precision}
    >
      <DatePicker.View view="day">
        <DatePicker.Context>
          {#snippet render(picker)}
            {@render viewControl()}
            <DatePicker.Table>
              <DatePicker.TableHead>
                <DatePicker.TableRow>
                  {#each picker().weekDays as weekDay (weekDay.long)}
                    <DatePicker.TableHeader>{weekDay.narrow}</DatePicker.TableHeader>
                  {/each}
                </DatePicker.TableRow>
              </DatePicker.TableHead>
              <DatePicker.TableBody>
                {#each picker().weeks as week, index (index)}
                  <DatePicker.TableRow>
                    {#each week as day (day.toString())}
                      <DatePicker.TableCell value={day}>
                        <DatePicker.TableCellTrigger>{day.day}</DatePicker.TableCellTrigger>
                      </DatePicker.TableCell>
                    {/each}
                  </DatePicker.TableRow>
                {/each}
              </DatePicker.TableBody>
            </DatePicker.Table>
          {/snippet}
        </DatePicker.Context>
      </DatePicker.View>

      <DatePicker.View view="month">
        <DatePicker.Context>
          {#snippet render(picker)}
            {@render viewControl()}
            <DatePicker.Table>
              <DatePicker.TableBody>
                {#each picker().getMonthsGrid({ columns: MONTH_COLUMNS, format: 'short' }) as months, index (index)}
                  <DatePicker.TableRow>
                    {#each months as month (month.value)}
                      <DatePicker.TableCell value={month.value}>
                        <DatePicker.TableCellTrigger>{month.label}</DatePicker.TableCellTrigger>
                      </DatePicker.TableCell>
                    {/each}
                  </DatePicker.TableRow>
                {/each}
              </DatePicker.TableBody>
            </DatePicker.Table>
          {/snippet}
        </DatePicker.Context>
      </DatePicker.View>

      <DatePicker.View view="year">
        <DatePicker.Context>
          {#snippet render(picker)}
            {@render viewControl()}
            <DatePicker.Table>
              <DatePicker.TableBody>
                {#each picker().getYearsGrid({ columns: YEAR_COLUMNS }) as years, index (index)}
                  <DatePicker.TableRow>
                    {#each years as year (year.value)}
                      <DatePicker.TableCell value={year.value}>
                        <DatePicker.TableCellTrigger>{year.label}</DatePicker.TableCellTrigger>
                      </DatePicker.TableCell>
                    {/each}
                  </DatePicker.TableRow>
                {/each}
              </DatePicker.TableBody>
            </DatePicker.Table>
          {/snippet}
        </DatePicker.Context>
      </DatePicker.View>
    </DatePicker.Root>
  {/key}
</div>

<style>
  /* Ark renders the parts; they are styled by the data-part names it gives them. */
  .calendar {
    --cell-size: var(--form-calendar-cell, 36px);
    padding: var(--space-2);
    border: 1px solid var(--form-rule);
    border-radius: var(--form-radius);
    background: var(--form-paper);
    color: var(--form-ink);
    font-family: var(--form-font);
  }

  .calendar :global(.view-control) {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: var(--space-1);
  }

  .calendar :global(.step),
  .calendar :global(.range) {
    border: none;
    border-radius: var(--radius-pill);
    background: none;
    color: var(--form-ink);
    cursor: pointer;
  }

  .calendar :global(.step) {
    width: 32px;
    height: 32px;
    font-size: 20px;
    line-height: 1;
  }

  .calendar :global(.range) {
    padding: 4px 12px;
    font-family: var(--form-label-font);
    font-size: 17px;
  }

  .calendar :global(.step:disabled) {
    opacity: 0.3;
    cursor: default;
  }

  .calendar :global(table) {
    width: 100%;
    border-collapse: collapse;
  }

  .calendar :global(th) {
    padding-bottom: 2px;
    font-family: var(--form-label-font);
    font-size: 13px;
    font-weight: 400;
    color: var(--form-soft-ink);
  }

  .calendar :global(td) {
    padding: 1px;
    text-align: center;
  }

  .calendar :global([data-part='table-cell-trigger']) {
    display: grid;
    place-items: center;
    min-width: var(--cell-size);
    height: var(--cell-size);
    margin: 0 auto;
    border: 1px solid transparent;
    border-radius: var(--radius-pill);
    font-size: 15px;
    cursor: pointer;
  }

  .calendar :global([data-view='month'] [data-part='table-cell-trigger']),
  .calendar :global([data-view='year'] [data-part='table-cell-trigger']) {
    width: 100%;
  }

  .calendar :global([data-part='table-cell-trigger'][data-today]) {
    border-color: var(--form-chip-edge);
  }

  .calendar :global([data-part='table-cell-trigger'][data-outside-range]) {
    color: var(--form-soft-ink);
    opacity: 0.5;
  }

  .calendar :global([data-part='table-cell-trigger'][data-disabled]) {
    opacity: 0.3;
    cursor: default;
  }

  .calendar :global([data-part='table-cell-trigger']:hover:not([data-disabled])) {
    background: var(--form-chip-bg);
  }

  .calendar :global([data-part='table-cell-trigger'][data-selected]) {
    border-color: var(--form-chosen-edge);
    background: var(--form-chosen-bg);
  }

  .calendar :global([data-part='table-cell-trigger']:focus-visible),
  .calendar :global(.step:focus-visible),
  .calendar :global(.range:focus-visible) {
    outline: 2px solid var(--form-chosen-edge);
    outline-offset: 1px;
  }
</style>
