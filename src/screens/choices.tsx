import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import type { Answer, FlowState, StepId } from '../flow/machine.ts';
import { trail } from '../flow/trail.ts';
import type { TrailControl, TrailRow } from '../flow/trail.ts';
import { SegmentedChoice } from '../ui/components.tsx';
import { Dropdown } from '../ui/Dropdown.tsx';
import { space, useTheme } from '../ui/theme.ts';

export interface ChoicesPanelProps {
  state: FlowState;
  /** A wide window shows the panel down the left; a narrow one folds it away under a bar at the top. */
  wide: boolean;
  /** Change an earlier answer. Returns an error to show, or null if it was accepted. */
  onRevise: (a: Answer) => string | null;
  /** Go back to the screen of an earlier question, with every answer kept. */
  onOpen: (step: StepId) => void;
}

/**
 * Everything chosen so far, each as a toggle or dropdown that can be changed. Changing one goes back to that
 * question and carries on from there; the name of a choice opens its question's screen.
 */
export function ChoicesPanel({ state, wide, onRevise, onOpen }: ChoicesPanelProps) {
  const t = useTheme();
  const { height } = useWindowDimensions();
  const [open, setOpen] = useState(false);
  const rows = trail(state);
  if (rows.length === 0) return null;

  const list = (
    <ChoiceList
      rows={rows}
      showHeading={wide}
      onRevise={onRevise}
      onOpen={(step) => {
        setOpen(false);
        onOpen(step);
      }}
    />
  );

  if (wide) {
    return (
      <View accessibilityLabel="Your choices" style={[styles.side, { backgroundColor: t.card, borderColor: t.border }]}>
        <ScrollView contentContainerStyle={styles.sideContent}>{list}</ScrollView>
      </View>
    );
  }

  return (
    <View accessibilityLabel="Your choices" style={[styles.top, { backgroundColor: t.card, borderColor: t.border }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityHint={open ? 'Hides your choices' : 'Shows your choices so you can change them'}
        onPress={() => setOpen((o) => !o)}
        style={styles.topBar}
      >
        <Text style={[styles.topTitle, { color: t.text }]}>Your choices ({rows.length})</Text>
        <Text style={{ color: t.muted, fontSize: 16 }}>{open ? '▴' : '▾'}</Text>
      </Pressable>
      {open ? (
        <ScrollView style={{ maxHeight: height * 0.6 }} contentContainerStyle={styles.topContent}>
          {list}
        </ScrollView>
      ) : null}
    </View>
  );
}

function ChoiceList({
  rows,
  showHeading,
  onRevise,
  onOpen,
}: {
  rows: TrailRow[];
  /** The folded-away version already has the title in its bar. */
  showHeading: boolean;
  onRevise: ChoicesPanelProps['onRevise'];
  onOpen: ChoicesPanelProps['onOpen'];
}) {
  const t = useTheme();
  const [errors, setErrors] = useState<Partial<Record<StepId, string>>>({});
  const change = (step: StepId, a: Answer) => {
    const error = onRevise(a);
    setErrors((cur) => ({ ...cur, [step]: error ?? undefined }));
  };
  return (
    <View style={{ gap: space.md }}>
      <View style={{ gap: 2 }}>
        {showHeading ? (
          <Text accessibilityRole="header" style={[styles.heading, { color: t.text }]}>
            Your choices
          </Text>
        ) : null}
        <Text style={[styles.hint, { color: t.muted }]}>Change one to go back to it and carry on from there. Tap a name to open its question.</Text>
      </View>
      {rows.map((row) => (
        <View key={row.step} style={[styles.row, { borderColor: t.border }]}>
          <Pressable
            accessibilityRole="link"
            accessibilityHint="Goes back to this question"
            onPress={() => onOpen(row.step)}
            hitSlop={6}
          >
            <Text style={[styles.rowTitle, { color: t.primary }]}>{row.title} ›</Text>
          </Pressable>
          <View style={row.controls.length > 1 ? styles.sideBySide : undefined}>
            {row.controls.map((c) => (
              <View key={c.label} style={row.controls.length > 1 ? styles.half : undefined}>
                <Control control={c} showLabel={row.controls.length > 1} onChange={(a) => change(row.step, a)} />
              </View>
            ))}
          </View>
          {errors[row.step] ? (
            <Text accessibilityRole="alert" style={[styles.error, { color: t.error }]}>
              {errors[row.step]}
            </Text>
          ) : null}
        </View>
      ))}
    </View>
  );
}

function Control({ control, showLabel, onChange }: { control: TrailControl; showLabel: boolean; onChange: (a: Answer) => void }) {
  const t = useTheme();
  switch (control.kind) {
    case 'toggle':
      return (
        <SegmentedChoice
          compact
          hideLabel
          label={control.label}
          value={control.value}
          options={control.options}
          onChange={(v) => v !== control.value && onChange(control.apply(v))}
        />
      );
    case 'dropdown':
      return (
        <Dropdown
          compact
          hideLabel={!showLabel}
          label={control.label}
          value={control.value}
          options={control.options}
          format={control.format}
          placeholder="Choose"
          onChange={(v) => v !== null && v !== control.value && onChange(control.apply(v))}
        />
      );
    case 'text':
      return <Text style={[styles.text, { color: t.text }]}>{control.value}</Text>;
  }
}

const styles = StyleSheet.create({
  side: { width: 300, flexShrink: 0, borderRightWidth: 1 },
  sideContent: { padding: space.md },
  top: { borderBottomWidth: 1 },
  topBar: { minHeight: 48, paddingHorizontal: space.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  topTitle: { fontSize: 16, fontWeight: '700' },
  topContent: { padding: space.md, paddingTop: 0 },
  heading: { fontSize: 18, fontWeight: '700' },
  hint: { fontSize: 13, lineHeight: 18 },
  row: { gap: 6, paddingTop: space.sm, borderTopWidth: 1 },
  rowTitle: { fontSize: 14, fontWeight: '700' },
  sideBySide: { flexDirection: 'row', gap: space.sm },
  half: { flex: 1 },
  text: { fontSize: 14, lineHeight: 20 },
  error: { fontSize: 13, lineHeight: 18 },
});
