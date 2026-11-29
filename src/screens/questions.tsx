import { useState } from 'react';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { AdArea } from '../ads/AdArea.tsx';
import { MAN_AGES, WOMAN_AGES } from '../flow/trail.ts';
import { promptFor } from '../flow/wording.ts';
import type { Answer, FlowState } from '../flow/machine.ts';
import { MILESTONES } from '../model/anchors.ts';
import type { MilestoneId } from '../model/types.ts';
import { Body, Button, CheckRow, ErrorText, NumberField, Screen, Title } from '../ui/components.tsx';
import { Dropdown } from '../ui/Dropdown.tsx';
import { space } from '../ui/theme.ts';

export interface QuestionProps {
  state: FlowState;
  /** Returns an error message to show, or null if the answer was accepted. */
  onAnswer: (a: Answer) => string | null;
  onBack: () => void;
}

const whole = (s: string): number => (/^\d+$/.test(s) ? Number(s) : NaN);

function Frame({ state, onBack, children }: { state: FlowState; onBack: () => void; children: ReactNode }) {
  const prompt = promptFor(state.step, state.voice, state.sex);
  return (
    <Screen>
      <Title>{prompt.title}</Title>
      {prompt.hint ? <Body muted>{prompt.hint}</Body> : null}
      {children}
      {state.history.length > 0 ? <Button label="Back" secondary onPress={onBack} /> : null}
    </Screen>
  );
}

function Choices({ options }: { options: { label: string; pick: () => string | null }[] }) {
  const [message, setMessage] = useState<string | null>(null);
  return (
    <View style={{ gap: space.sm }}>
      {options.map((o) => (
        <Button key={o.label} label={o.label} onPress={() => setMessage(o.pick())} />
      ))}
      <ErrorText>{message}</ErrorText>
    </View>
  );
}

function OneDropdown(props: {
  label: string;
  placeholder: string;
  options: readonly number[];
  emptyError: string;
  /** The value chosen the last time this question was answered, so going back shows it again. */
  initial?: number;
  /** How to show each option in the list. Defaults to the number. */
  format?: (n: number) => string;
  submit: (n: number) => string | null;
}) {
  // A remembered value is only shown if it is still on the list (a man's age of 70 is not offered once she is chosen).
  const [value, setValue] = useState<number | null>(
    props.initial !== undefined && props.options.includes(props.initial) ? props.initial : null,
  );
  const [error, setError] = useState<string | null>(null);
  return (
    <View style={{ gap: space.md }}>
      <Dropdown
        label={props.label}
        value={value}
        options={props.options}
        placeholder={props.placeholder}
        format={props.format}
        onChange={setValue}
      />
      <ErrorText>{error}</ErrorText>
      <Button label="Continue" onPress={() => setError(value === null ? props.emptyError : props.submit(value))} />
    </View>
  );
}

function TwoNumbers(props: {
  labelA: string;
  labelB: string;
  initialA?: number;
  initialB?: number;
  submit: (a: number, b: number) => string | null;
}) {
  const [a, setA] = useState(props.initialA === undefined ? '' : String(props.initialA));
  const [b, setB] = useState(props.initialB === undefined ? '' : String(props.initialB));
  const [error, setError] = useState<string | null>(null);
  return (
    <View style={{ gap: space.md }}>
      <NumberField label={props.labelA} value={a} onChange={setA} />
      <NumberField label={props.labelB} value={b} onChange={setB} />
      <ErrorText>{error}</ErrorText>
      <Button
        label="Continue"
        onPress={() => {
          const x = whole(a);
          const y = whole(b);
          setError(Number.isNaN(x) || Number.isNaN(y) ? 'Enter whole numbers in both boxes.' : props.submit(x, y));
        }}
      />
    </View>
  );
}

function TestsForm({ state, onAnswer }: { state: FlowState; onAnswer: QuestionProps['onAnswer'] }) {
  const reached = state.gestationDays ?? 0;
  const tests = MILESTONES.filter((m) => m.kind === 'test' && m.id !== 'positive4w' && m.days <= reached);
  // Tests ticked before going back stay ticked, as long as that stage has still been reached.
  const [ticked, setTicked] = useState<MilestoneId[]>(
    (state.drafts.tests?.tests ?? []).filter((id) => tests.some((m) => m.id === id)),
  );
  const [error, setError] = useState<string | null>(null);
  return (
    <View style={{ gap: space.sm }}>
      <Body muted>A positive pregnancy test is counted automatically.</Body>
      {tests.length === 0 ? <Body>No scans or screening tests are due yet at this stage.</Body> : null}
      {tests.map((m) => (
        <CheckRow
          key={m.id}
          label={m.label}
          checked={ticked.includes(m.id)}
          onToggle={() => setTicked((cur) => (cur.includes(m.id) ? cur.filter((x) => x !== m.id) : [...cur, m.id]))}
        />
      ))}
      <ErrorText>{error}</ErrorText>
      <Button label="See the chances" onPress={() => setError(onAnswer({ step: 'tests', tests: ticked }))} />
    </View>
  );
}

export function Question({ state, onAnswer, onBack }: QuestionProps) {
  const yesNo = (make: (v: boolean) => Answer) => [
    { label: 'Yes', pick: () => onAnswer(make(true)) },
    { label: 'No', pick: () => onAnswer(make(false)) },
  ];

  let body: ReactNode = null;
  switch (state.step) {
    case 'mode':
      body = (
        <Choices
          options={[
            { label: 'It is for me', pick: () => onAnswer({ step: 'mode', mode: 'you' }) },
            { label: 'It is theoretical', pick: () => onAnswer({ step: 'mode', mode: 'theoretical' }) },
            { label: 'Explore the data', pick: () => onAnswer({ step: 'mode', mode: 'explore' }) },
          ]}
        />
      );
      break;
    case 'age':
      body = (
        <OneDropdown
          label="Age in years"
          placeholder="Choose an age"
          options={state.sex === 'male' ? MAN_AGES : WOMAN_AGES}
          emptyError="Choose an age to continue."
          initial={state.drafts.age?.age}
          submit={(n) => onAnswer({ step: 'age', age: n })}
        />
      );
      break;
    case 'sex':
      body = (
        <Choices
          options={[
            { label: 'Female', pick: () => onAnswer({ step: 'sex', sex: 'female' }) },
            { label: 'Male', pick: () => onAnswer({ step: 'sex', sex: 'male' }) },
          ]}
        />
      );
      break;
    case 'hasPartner':
      // The question is "currently single?", so Yes means no partner.
      body = <Choices options={yesNo((single) => ({ step: 'hasPartner', hasPartner: !single }))} />;
      break;
    case 'partnerAge':
      body = (
        <OneDropdown
          label="Her age in years"
          placeholder="Choose her age"
          options={WOMAN_AGES}
          emptyError="Choose her age to continue."
          initial={state.drafts.partnerAge?.age}
          submit={(n) => onAnswer({ step: 'partnerAge', age: n })}
        />
      );
      break;
    case 'pregnant':
      body = <Choices options={yesNo((v) => ({ step: 'pregnant', pregnant: v }))} />;
      break;
    case 'gestation':
      body = (
        <TwoNumbers
          labelA="Weeks"
          labelB="Days (0 to 6)"
          initialA={state.drafts.gestation?.weeks}
          initialB={state.drafts.gestation?.days}
          submit={(w, d) => onAnswer({ step: 'gestation', weeks: w, days: d })}
        />
      );
      break;
    case 'tests':
      body = <TestsForm state={state} onAnswer={onAnswer} />;
      break;
    default:
      body = null;
  }

  return (
    <Frame state={state} onBack={onBack}>
      {body}
      {/* Only the very first question may show an advert: it has had no personal answer yet. */}
      {state.step === 'mode' ? <AdArea page="mode" /> : null}
    </Frame>
  );
}
