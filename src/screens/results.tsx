import { useState } from 'react';
import { Text, View } from 'react-native';
import { compareLabel, comparedSeriesLabel, gapText, promptFor } from '../flow/wording.ts';
import type { FlowState } from '../flow/machine.ts';
import {
  compareAges,
  cumulativeChance,
  liveBirthWithinCycles,
  perCyclePregnancy,
  pregnancyChances,
  startingAges,
  tryingResults,
} from '../model/odds.ts';
import type { TryingResults } from '../model/odds.ts';
import { parsePercent, ratePerCycle } from '../model/ownRate.ts';
import { firstBirthShares, suggestedMotherAge } from '../model/parents.ts';
import { eachCycleRows, stageName, stageRows } from '../ui/chanceRows.ts';
import { BirthRecords } from './birthRecords.tsx';
import type { ChancePoint, ChanceRow } from '../ui/chanceRows.ts';
import type { MilestoneChance, SourceStatus } from '../model/types.ts';
import { MAX_AGE, MIN_AGE } from '../model/types.ts';
import {
  Bar,
  Body,
  Button,
  Card,
  Disclaimer,
  ErrorText,
  Heading,
  NumberField,
  Row,
  Screen,
  SegmentedChoice,
  StatusBadge,
  Title,
} from '../ui/components.tsx';
import { Dropdown } from '../ui/Dropdown.tsx';
import { STATUS_LABEL, cycleCount, lowerFirst, pct, range, weeksDays } from '../ui/format.ts';
import { space, useTheme } from '../ui/theme.ts';

export interface ResultProps {
  state: FlowState;
  onBack: () => void;
  onRestart: () => void;
  onSources: () => void;
}

export function Footer({ onBack, onRestart, onSources }: Pick<ResultProps, 'onBack' | 'onRestart' | 'onSources'>) {
  return (
    <View style={{ gap: space.sm }}>
      <Disclaimer />
      <Button label="How these numbers were made" secondary onPress={onSources} />
      <Button label="Back" secondary onPress={onBack} />
      <Button label="Start again" secondary onPress={onRestart} />
    </View>
  );
}

function MilestoneList({ items }: { items: MilestoneChance[] }) {
  return (
    <View style={{ gap: space.md }}>
      {items.map((m) => (
        <View key={m.milestone.id} style={{ gap: 4 }}>
          <Row label={stageName(m)} value={pct(m.chance)} />
          <Bar value={m.chance} label={`${stageName(m)}: ${pct(m.chance)}`} />
          <StatusBadge status={m.status} />
        </View>
      ))}
    </View>
  );
}

const READING_NOTE =
  'Each figure is the chance of a live birth once that stage has been reached normally. For a positive test it assumes ' +
  'the test was taken around the day a period is due. It is not a success rate per attempt, and it cannot be compared ' +
  'with IVF success rates.';

/** The note under "Chance of a live birth at each stage" on the fertility results, where the positive test is not a stage. */
const TRYING_READING_NOTE =
  'Each figure is the chance of a live birth once that stage has been reached normally. They assume the positive test ' +
  'was taken around the day a period is due. They are not a success rate per attempt, and they cannot be compared ' +
  'with IVF success rates.';

const LIST_CYCLE_OPTIONS = range(1, 60);
const cyclesLabel = (n: number): string => `${n} ${n === 1 ? 'cycle' : 'cycles'}`;

/**
 * The chance of a live birth within a chosen number of cycles (12, a year of trying, to start with) if she starts at
 * each age, using the standard for that age. Shown above the stage-by-stage chances.
 *
 * It opens with her own age, then two years older and five years older, and not the years in between (for a woman of
 * 25: 25, 27 and 30), and expands to every age from 18 to 50. Her own age is highlighted in the second colour so it can be read
 * against the rest.
 *
 * When she has entered her own chance of a positive test each cycle, her age appears twice, first with that fertility
 * rate and then with the standard rate for her age. The other ages always use the standard.
 *
 * The age chosen under "Compare with" is marked, and is added to the list if it is not already in it: an earlier age
 * above hers, a later one below the others.
 */
function StartingYearList(props: {
  age: number;
  /** What to call her age, such as "current age". */
  currentLabel?: string;
  /** Her own chance of a positive test each cycle (percent), when she has entered one. */
  ownRate?: number;
  /** The age chosen under "Compare with", which is marked in the list. */
  compareAge?: number;
  note?: string;
}) {
  const { age, ownRate, compareAge, note } = props;
  const t = useTheme();
  const [cycles, setCycles] = useState<number | null>(12);
  const [expanded, setExpanded] = useState(false);
  const n = cycles ?? 12;
  const usual = startingAges(age, expanded);
  const ages = startingAges(age, expanded, compareAge);
  // The older ages listed before the list is expanded, for the sentence under the dropdown ("two years older").
  const ahead = usual.filter((a) => a > age).map((a) => gapText(a - age).toLowerCase());
  const openingText =
    ahead.length === 0 ? 'Her age' : ahead.length === 1 ? `Her age and ${ahead[0]}` : `Her age, ${ahead[0]} and ${ahead[1]}`;
  // Each age other than hers is named by its gap from hers, as in the dropdown: "Five years older", "Three years younger".
  const yearsNote = (y: number): string => {
    if (y === 0) return props.currentLabel ?? 'current age';
    return `${gapText(y)}${compareAge === age + y ? ' (compared with)' : ''}`;
  };
  interface Entry {
    key: string;
    label: string;
    note: string;
    chance: number;
    color?: string;
  }
  const entries: Entry[] = [];
  for (const a of ages) {
    if (a === age && ownRate !== undefined) {
      entries.push({
        key: `${a}-own`,
        label: `Age ${a}: your fertility rate ${pct(ownRate)}`,
        note: `${yearsNote(0)}; your figure is an assumption`,
        chance: liveBirthWithinCycles(a, n, ownRate),
        color: t.accent,
      });
      entries.push({
        key: `${a}-standard`,
        label: `Age ${a}: standard fertility rate ${pct(perCyclePregnancy(a))}`,
        note: yearsNote(0),
        chance: liveBirthWithinCycles(a, n),
      });
    } else {
      entries.push({
        key: String(a),
        label: `Age ${a}`,
        note: yearsNote(a - age),
        chance: liveBirthWithinCycles(a, n),
        color: a === age ? t.accent : undefined,
      });
    }
  }
  return (
    <>
      <Heading>{`Chance of a live birth within ${cyclesLabel(n)}, by starting age`}</Heading>
      <Dropdown
        label="Number of cycles"
        value={cycles}
        options={LIST_CYCLE_OPTIONS}
        format={cyclesLabel}
        placeholder="Choose the number of cycles"
        onChange={(v) => v !== null && setCycles(v)}
      />
      <Body muted>
        {expanded
          ? `If she starts at each age from ${MIN_AGE} to ${MAX_AGE}, using the standard for that age. Her age is highlighted.`
          : `${openingText}, using the standard for each age. Her age is highlighted.${
              ages.length > usual.length ? ' The age compared with is added too.' : ''
            }`}
      </Body>
      {note ? <Body muted>{note}</Body> : null}
      <View style={{ gap: space.sm }}>
        {entries.map((e) => (
          <View key={e.key} style={{ gap: 2 }}>
            <Row label={e.label} note={e.note} value={pct(e.chance, 0)} />
            <Bar value={e.chance} label={`${e.label}: ${pct(e.chance, 0)} within ${cyclesLabel(n)}`} color={e.color} />
          </View>
        ))}
      </View>
      <Button
        label={expanded ? 'Show fewer ages' : `Show every age from ${MIN_AGE} to ${MAX_AGE}`}
        secondary
        onPress={() => setExpanded((e) => !e)}
      />
    </>
  );
}

/**
 * "Chance of a live birth at each stage" for trying now, with the same stages underneath for the age chosen under
 * "Compare with" (the same age to begin with): for each stage the bar for now is on top and the bar for the other age
 * below. If the same age is chosen, which is where it starts, there is nothing to compare, so only the stages for now
 * are shown.
 */
function StagesCompare({ age, compareAge, note }: { age: number; compareAge: number; note?: string }) {
  const { now, other } = compareAges(age, compareAge);
  // The first stage is the chance of a live birth after a 4-week positive test (named as such, see stageName), and the
  // others follow from 5 weeks. All of them are chances of a live birth; the chance of the test itself is in "Each cycle".
  const nowStages = now.milestones;
  const otherStages = other.milestones;
  return (
    <>
      <Heading>Chance of a live birth at each stage</Heading>
      <Body muted>{TRYING_READING_NOTE}</Body>
      {note ? <Body muted>{note}</Body> : null}
      {compareAge === age ? (
        <StageSection now={nowStages} />
      ) : (
        <>
          <Body muted>
            {`Starting now at ${age}, compared with starting at ${compareAge}${
              compareAge === MAX_AGE ? ' (the oldest age the model covers)' : ''
            }.`}
          </Body>
          <StageSection
            nowLabel={comparedSeriesLabel(age, age)}
            laterLabel={comparedSeriesLabel(age, compareAge)}
            now={nowStages}
            later={otherStages}
          />
        </>
      )}
    </>
  );
}

const STAGES_SHOWN = 5;

/** The stage-by-stage chances, folded to the first 5 stages until the rest are asked for. */
function StageSection(props: { nowLabel?: string; laterLabel?: string; now: MilestoneChance[]; later?: MilestoneChance[] }) {
  const t = useTheme();
  const [expanded, setExpanded] = useState(false);
  const count = expanded ? props.now.length : Math.min(STAGES_SHOWN, props.now.length);
  const folded = props.now.length - STAGES_SHOWN;
  return (
    <>
      {props.later && props.nowLabel && props.laterLabel ? (
        <ChanceBars
          series={[
            { label: props.nowLabel, color: t.primary },
            { label: props.laterLabel, color: t.accent },
          ]}
          rows={stageRows(props.now.slice(0, count), props.later.slice(0, count))}
        />
      ) : (
        <MilestoneList items={props.now.slice(0, count)} />
      )}
      {folded > 0 ? (
        <Button
          label={expanded ? 'Show fewer stages' : `Show all ${props.now.length} stages`}
          secondary
          onPress={() => setExpanded((e) => !e)}
        />
      ) : null}
    </>
  );
}

type RateMode = 'percent' | 'counts';
const CONCEPTION_OPTIONS = range(0, 15);
const CYCLE_OPTIONS = range(1, 60);
const COMPARE_AGES = range(MIN_AGE, MAX_AGE);

/**
 * The fertility results. The chance of a positive test each cycle starts at the standard for her age and can be
 * overwritten, either as a percentage or as conceptions out of cycles. Under it, "Compare with" picks a second age
 * (her own age to begin with, so only that age is shown; any age from 18 to 50) that the rest of the page is compared with: the tables,
 * the by-starting-age list and the stage chances. An own figure is shown beside the standard for her age, and the
 * age compared with always uses the standard.
 */
export function TryingScreen(props: ResultProps) {
  const { state } = props;
  const age = state.femaleAge!;
  // A man with no partner arrives here straight from the first-birth shares, with the ages at which they would start trying.
  const scenario = state.hasPartner === false;
  return (
    <Screen>
      <Title>{scenario ? `If they start to conceive when she is ${age}` : promptFor('resultsTrying', state.voice).title}</Title>
      <Body muted>
        {scenario
          ? `He is ${state.maleAge} and she is ${age}. Her age sets these figures, using the typical fertility for that age.`
          : `Age ${age}, using the typical fertility for that age.`}
      </Body>
      <TryingContent age={age} currentLabel={scenario ? 'the age she starts at' : 'current age'} />
      <Footer {...props} />
    </Screen>
  );
}

/**
 * Everything on the fertility results under the title and the line about the age: the fertility rate, the age to compare
 * with, "Each cycle", the lists and plots, and the cycles tables. It holds its own state (the own rate typed, the age
 * compared with), so a screen that changes the age should key it by the age to start again from the standard.
 */
export function TryingContent({ age, currentLabel }: { age: number; currentLabel: string }) {
  const theme = useTheme();
  const standard = tryingResults(age);
  const standardRate = standard.perCyclePregnancy;

  const [mode, setMode] = useState<RateMode>('percent');
  const [percentText, setPercentText] = useState(String(standardRate));
  const [conceptions, setConceptions] = useState<number | null>(null);
  const [cycles, setCycles] = useState<number | null>(null);
  // The age compared with starts on her own age, so only the selected age is shown until another one is chosen.
  const [compareAge, setCompareAge] = useState<number>(age);

  let own: number | null = null;
  let error: string | null = null;
  let counted: { rate: number } | null = null;
  if (mode === 'percent') {
    own = parsePercent(percentText);
    if (own === null) error = 'Enter a number above 0 and up to 100.';
  } else if (conceptions !== null && cycles !== null) {
    if (conceptions > cycles) {
      error = 'You cannot have more conceptions than cycles.';
    } else {
      const rate = ratePerCycle(conceptions, cycles);
      own = rate;
      counted = { rate };
    }
  }
  const overridden = own !== null && Math.abs(own - standardRate) > 1e-9;
  const mine = overridden ? tryingResults(age, { ownPerCyclePregnancyPct: own! }) : null;
  const reset = () => {
    setMode('percent');
    setPercentText(String(standardRate));
    setConceptions(null);
    setCycles(null);
  };
  // Columns, left to right: your figure (only when it differs from the standard), the standard for her age, and the
  // standard for the age compared with (left out if the same age is chosen). The cycles entered (conceptions and
  // cycles mode) get their own row.
  const withinCycles = mode === 'counts' && counted !== null && cycles !== null ? cycles : undefined;
  // Each column has a colour for its bars; the standard for her age and the age compared with keep the colours they
  // have in the plots below.
  const columns: { head: string; color: string; r: TryingResults }[] = [];
  if (mine) columns.push({ head: 'Your figure', color: theme.own, r: mine });
  columns.push({ head: `Standard (age ${age})`, color: theme.primary, r: standard });
  if (compareAge !== age) columns.push({ head: `Standard (age ${compareAge})`, color: theme.accent, r: tryingResults(compareAge) });
  const heads = columns.map((c) => c.head);
  const results = columns.map((c) => c.r);
  const rows = compareRows(results);
  const eachCycle = eachCycleRows(results, withinCycles);
  const change = compareAges(age, compareAge).liveBirthWithin12Change;
  const rounded = Math.round(change);

  return (
    <>
      <Card>
        <Heading>Fertility rate</Heading>
        <Body>
          {`The standard for age ${age} is ${pct(standardRate)} chance of a positive test each cycle. Change it to use your own figure, as a percentage or as conceptions out of cycles. Count only the cycles you were trying, not the cycles while pregnant.`}
        </Body>
        <SegmentedChoice
          label="How do you want to enter it?"
          value={mode}
          onChange={(v) => setMode(v as RateMode)}
          options={[
            { value: 'percent', label: 'Percentage' },
            { value: 'counts', label: 'Conceptions and cycles' },
          ]}
        />
        {mode === 'percent' ? (
          <NumberField
            label="Chance of a positive test each cycle (%)"
            value={percentText}
            onChange={setPercentText}
            placeholder={`For example 28 (standard is ${standardRate})`}
          />
        ) : (
          <View style={{ gap: space.md }}>
            <Dropdown label="Conceptions (positive tests)" value={conceptions} options={CONCEPTION_OPTIONS} placeholder="Choose" onChange={setConceptions} />
            <Dropdown label="Cycles you were trying" value={cycles} options={CYCLE_OPTIONS} placeholder="Choose" onChange={setCycles} />
          </View>
        )}
        <ErrorText>{error}</ErrorText>
        {counted ? (
          <View
            accessible
            accessibilityLabel={`${conceptions} ${conceptions === 1 ? 'conception' : 'conceptions'} in ${cycles} ${cycles === 1 ? 'cycle' : 'cycles'} is ${pct(counted.rate)} each cycle`}
          >
            <Body>{`${conceptions} ${conceptions === 1 ? 'conception' : 'conceptions'} in ${cycles} ${cycles === 1 ? 'cycle' : 'cycles'} is`}</Body>
            <Text style={{ color: theme.text, fontSize: 36, lineHeight: 44, fontWeight: '800' }}>{pct(counted.rate)}</Text>
            <Body>each cycle.</Body>
          </View>
        ) : null}
        {overridden || mode === 'counts' ? <Button label={`Use the standard (${pct(standardRate)})`} secondary onPress={reset} /> : null}
      </Card>
      <Card>
        <Dropdown
          label="Age to compare with"
          value={compareAge}
          options={COMPARE_AGES}
          format={(n) => compareLabel(age, n)}
          placeholder="Choose an age"
          onChange={(v) => v !== null && setCompareAge(v)}
        />
      </Card>
      {mine ? (
        <Body muted>
          {`Your own figure is an assumption. It applies to age ${age} only and is shown beside the standard for that age. The age compared with always uses the standard for that age.`}
        </Body>
      ) : null}
      <Heading>Each cycle</Heading>
      <ChanceBars series={columns.map((c) => ({ label: c.head, color: c.color }))} rows={eachCycle} />
      {compareAge === age ? (
        <Body muted>Choose a different age to compare with to see how the chances change.</Body>
      ) : (
        <Text style={{ color: theme.text, fontSize: 16, fontWeight: '700' }}>
          {rounded === 0
            ? `About the same standard chance within 12 cycles at ${compareAge} as at ${age}.`
            : `Standard chance within 12 cycles: ${change > 0 ? '+' : ''}${rounded} percentage ${Math.abs(rounded) === 1 ? 'point' : 'points'} at ${compareAge} compared with ${age}.`}
        </Text>
      )}
      <StartingYearList
        age={age}
        currentLabel={currentLabel}
        ownRate={own !== null && overridden ? own : undefined}
        compareAge={compareAge}
        note={mine ? 'Your own fertility rate is used for her age only, shown next to the standard for that age. The other ages use the standard.' : undefined}
      />
      <StagesCompare age={age} compareAge={compareAge} note={mine ? 'These use the standard for each age, not your own figure.' : undefined} />
      <Heading>Cycles to reach each chance of a positive test</Heading>
      <CompareTable heads={heads} rows={rows.cyclesTest} />
      <Heading>Cycles to reach each chance of a live birth</Heading>
      <CompareTable heads={heads} rows={rows.cyclesBirth} />
    </>
  );
}

interface CompareCell {
  text: string;
  status?: SourceStatus;
}

interface CompareRowData {
  label: string;
  /** One cell for each column, in the order of the table's heads. */
  cells: CompareCell[];
}

const COLUMN = 84;
/** With three columns the label goes on a line of its own above its values, so the columns can be narrower. */
const COLUMN_NARROW = 76;

/**
 * A side-by-side table: a head for each column and, for each row, its label and one value for every column. With
 * two columns or fewer the label sits to the left of the values. With three it sits above them, so a long label
 * still has room on a phone.
 */
function CompareTable({ heads, rows }: { heads: string[]; rows: CompareRowData[] }) {
  const t = useTheme();
  const stacked = heads.length > 2;
  const width = stacked ? COLUMN_NARROW : COLUMN;
  const cell = (c: CompareCell, i: number) => (
    <View key={i} style={{ width, alignItems: 'flex-end' }}>
      <Text style={{ color: t.text, fontSize: 16, fontWeight: '700' }}>{c.text}</Text>
      {c.status ? <Text style={{ color: t.status[c.status], fontSize: 12, fontWeight: '600' }}>{STATUS_LABEL[c.status]}</Text> : null}
    </View>
  );
  return (
    <Card>
      <View style={{ flexDirection: 'row', gap: space.sm, paddingBottom: space.xs, borderBottomWidth: 1, borderBottomColor: t.border }}>
        <View style={{ flex: 1 }} />
        {heads.map((h) => (
          <View key={h} style={{ width, alignItems: 'flex-end' }}>
            <Text style={{ color: t.muted, fontSize: 14, fontWeight: '700', textAlign: 'right' }}>{h}</Text>
          </View>
        ))}
      </View>
      {rows.map((r) =>
        stacked ? (
          <View key={r.label} style={{ gap: 2, paddingVertical: 4 }}>
            <Text style={{ color: t.text, fontSize: 16 }}>{r.label}</Text>
            <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' }}>
              <View style={{ flex: 1 }} />
              {r.cells.map(cell)}
            </View>
          </View>
        ) : (
          <View key={r.label} style={{ flexDirection: 'row', gap: space.sm, alignItems: 'flex-start', paddingVertical: 4 }}>
            <Text style={{ color: t.text, fontSize: 16, flex: 1 }}>{r.label}</Text>
            {r.cells.map(cell)}
          </View>
        ),
      )}
    </Card>
  );
}

/** One set of bars across the lines of a plot (for example "Standard (age 33)"), in its own colour. */
interface ChanceSeries {
  label: string;
  color: string;
}

/**
 * Chances as a plot in the same style as the by-starting-age plot. Every line has a bar for each series (your
 * figure, now, an age compared with), with the value and its evidence label beside it. A plot with one series needs
 * no legend, so each line is just its label, value and bar. Used for the stages of a pregnancy, for the positive
 * test, and for "Each cycle".
 */
function ChanceBars({ series, rows }: { series: ChanceSeries[]; rows: ChanceRow[] }) {
  const t = useTheme();
  const valueText = (p: ChancePoint) => pct(p.chance, p.digits);
  const evidence = (p: ChancePoint) =>
    p.status ? <Text style={{ color: t.status[p.status], fontSize: 12, fontWeight: '600' }}>{`  ${STATUS_LABEL[p.status]}`}</Text> : null;

  if (series.length === 1) {
    return (
      <View style={{ gap: space.md }}>
        {rows.map((r) => (
          <View key={r.key} style={{ gap: 4 }}>
            <Row label={r.label} value={valueText(r.points[0])} />
            <Bar value={r.points[0].chance} color={series[0].color} label={`${r.label}: ${valueText(r.points[0])}`} />
            {r.points[0].status ? <StatusBadge status={r.points[0].status} /> : null}
          </View>
        ))}
      </View>
    );
  }

  const line = (s: ChanceSeries, rowLabel: string, p: ChancePoint) => (
    <View key={s.label} style={{ gap: 2 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: space.sm }}>
        <Text style={{ color: t.muted, fontSize: 13, flexShrink: 1 }}>{s.label}</Text>
        <Text style={{ color: t.text, fontSize: 15, fontWeight: '700' }}>
          {valueText(p)}
          {evidence(p)}
        </Text>
      </View>
      <Bar value={p.chance} color={s.color} label={`${rowLabel}, ${s.label}: ${valueText(p)}`} />
    </View>
  );
  return (
    <View style={{ gap: space.md }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md }}>
        {series.map((s) => (
          <View key={s.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={{ width: 14, height: 14, borderRadius: 3, backgroundColor: s.color }} />
            <Text style={{ color: t.text, fontSize: 14 }}>{s.label}</Text>
          </View>
        ))}
      </View>
      {rows.map((r) => (
        <View key={r.key} style={{ gap: 6 }}>
          <Text style={{ color: t.text, fontSize: 16, fontWeight: '600' }}>{r.label}</Text>
          {series.map((s, i) => line(s, r.label, r.points[i]))}
        </View>
      ))}
    </View>
  );
}

/** The "cycles to reach each chance" rows for any number of sets of results, one table column for each. */
function compareRows(results: TryingResults[]) {
  const first = results[0];
  const cyclesBirth: CompareRowData[] = first.cyclesToLiveBirth.map((c, i) => ({
    label: `${c.target}% chance of a live birth`,
    cells: results.map((r) => ({ text: cycleCount(r.cyclesToLiveBirth[i].cycles) })),
  }));
  const cyclesTest: CompareRowData[] = first.cyclesToPregnancy.map((c, i) => ({
    label: `${c.target}% chance of a positive test`,
    cells: results.map((r) => ({ text: cycleCount(r.cyclesToPregnancy[i].cycles) })),
  }));
  return { cyclesBirth, cyclesTest };
}

export function ChancesScreen(props: ResultProps) {
  const { state } = props;
  const age = state.femaleAge!;
  const days = state.gestationDays!;
  const t = useTheme();
  const p = pregnancyChances(age, days, state.testsDone);
  // Colour is not the only signal: each state also has its own words and mark.
  const stateLabel = { done: '✓ Done', notRecorded: '! Passed, no test recorded', upcoming: 'Still to come' } as const;
  const legend = [
    { state: 'done', text: 'Done' },
    { state: 'notRecorded', text: 'Can be done, not recorded' },
    { state: 'upcoming', text: 'Not reached yet' },
  ] as const;
  return (
    <Screen>
      <Title>{promptFor('chances', state.voice).title}</Title>
      <Body muted>{`Age ${age}, ${weeksDays(days)} pregnant.`}</Body>
      <Card>
        <Body muted>Chance of a live birth, given what is confirmed so far</Body>
        <Text accessibilityRole="header" style={{ fontSize: 40, fontWeight: '800', color: t.text }}>
          {pct(p.current.chance)}
        </Text>
        <Body>{`Based on: ${lowerFirst(p.current.milestone.label)}.`}</Body>
        <StatusBadge status={p.current.status} />
        {p.next ? (
          <Body muted>{`If the next stage goes normally (${lowerFirst(p.next.milestone.label)}): ${pct(p.next.chance)}.`}</Body>
        ) : null}
      </Card>
      <Body muted>{READING_NOTE}</Body>
      <Heading>Every stage</Heading>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md }}>
        {legend.map((l) => (
          <View key={l.state} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View
              style={{ width: 16, height: 16, borderRadius: 4, borderWidth: 1, backgroundColor: t.stage[l.state].bg, borderColor: t.stage[l.state].border }}
            />
            <Text style={{ color: t.text, fontSize: 14 }}>{l.text}</Text>
          </View>
        ))}
      </View>
      <View style={{ gap: space.sm }}>
        {p.entries.map((e) => (
          <View
            key={e.milestone.id}
            style={{
              gap: 4,
              padding: 12,
              borderWidth: 1,
              borderRadius: 14,
              backgroundColor: t.stage[e.state].bg,
              borderColor: t.stage[e.state].border,
            }}
          >
            <Row label={e.milestone.label} value={pct(e.chance)} note={stateLabel[e.state]} />
            <Bar value={e.chance} trackColor={t.stageTrack} label={`${e.milestone.label}: ${pct(e.chance)}`} />
            <StatusBadge status={e.status} />
          </View>
        ))}
      </View>
      <Body muted>
        Each figure assumes that stage was reached with a normal result. Stages from 6 weeks onward are working estimates,
        labelled {STATUS_LABEL.assumption.toLowerCase()}, until they have been reviewed against better data.
      </Body>
      <Footer {...props} />
    </Screen>
  );
}

const HER_AGES = range(MIN_AGE, MAX_AGE);

/**
 * The birth records for a man's age (a man with no partner), with a box at the top to choose her age. Her age starts
 * as the most common age of mothers at a first birth when the father is his exact age (37 for a father of 45), or as
 * the age chosen before when coming back to this screen. Continuing carries her age on to the chances to conceive.
 */
export function BirthSharesScreen(props: ResultProps & { onContinue: (femaleAge: number) => string | null }) {
  const { state } = props;
  const his = state.maleAge!;
  const suggested = suggestedMotherAge(his);
  const remembered = state.drafts.birthShares?.femaleAge;
  const [her, setHer] = useState<number>(remembered !== undefined && HER_AGES.includes(remembered) ? remembered : suggested);
  const [error, setError] = useState<string | null>(null);
  const hasBirths = firstBirthShares(his, her).fatherAgeBirths > 0;
  return (
    <Screen>
      <Title>{promptFor('birthShares', state.voice).title}</Title>
      <Card>
        <Heading>Her age</Heading>
        <Body>
          {hasBirths
            ? `It starts at ${suggested}, the most common age of mothers at a first birth when the father is ${his}. Choose any age from ${MIN_AGE} to ${MAX_AGE}. It sets the figures below and the chances to conceive that follow.`
            : `No first births with a father aged ${his} were recorded, so it starts at ${suggested}. Choose any age from ${MIN_AGE} to ${MAX_AGE}. It sets the figures below and the chances to conceive that follow.`}
        </Body>
        <Dropdown
          label="Her age"
          value={her}
          options={HER_AGES}
          placeholder="Choose her age"
          onChange={(v) => v !== null && setHer(v)}
        />
        {her !== suggested ? <Button label={`Use the most common age (${suggested})`} secondary onPress={() => setHer(suggested)} /> : null}
      </Card>
      <Body muted>{`He is ${his} and she is ${her}. ${promptFor('birthShares', state.voice).hint}`}</Body>
      <BirthRecords his={his} her={her} pov="his" />
      <View style={{ gap: space.sm }}>
        <ErrorText>{error}</ErrorText>
        <Button label="Continue" onPress={() => setError(props.onContinue(her))} />
        <Button label="Back" secondary onPress={props.onBack} />
      </View>
      <Disclaimer />
    </Screen>
  );
}
