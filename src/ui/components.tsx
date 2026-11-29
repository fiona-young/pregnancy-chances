import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { SourceStatus } from '../model/types.ts';
import { STATUS_LABEL } from './format.ts';
import { space, useTheme } from './theme.ts';

export function Screen({ children }: { children: ReactNode }) {
  const t = useTheme();
  return (
    <ScrollView style={{ backgroundColor: t.bg }} contentContainerStyle={styles.screen} keyboardShouldPersistTaps="handled">
      <View style={styles.column}>{children}</View>
    </ScrollView>
  );
}

export function Title({ children }: { children: ReactNode }) {
  const t = useTheme();
  return (
    <Text accessibilityRole="header" style={[styles.title, { color: t.text }]}>
      {children}
    </Text>
  );
}

export function Heading({ children }: { children: ReactNode }) {
  const t = useTheme();
  return (
    <Text accessibilityRole="header" style={[styles.heading, { color: t.text }]}>
      {children}
    </Text>
  );
}

export function Body({ children, muted }: { children: ReactNode; muted?: boolean }) {
  const t = useTheme();
  return <Text style={[styles.body, { color: muted ? t.muted : t.text }]}>{children}</Text>;
}

export function ErrorText({ children }: { children?: string | null }) {
  const t = useTheme();
  if (!children) return null;
  return (
    <Text accessibilityRole="alert" style={[styles.body, { color: t.error }]}>
      {children}
    </Text>
  );
}

export function Card({ children }: { children: ReactNode }) {
  const t = useTheme();
  return <View style={[styles.card, { backgroundColor: t.card, borderColor: t.border }]}>{children}</View>;
}

interface ButtonProps {
  label: string;
  onPress: () => void;
  secondary?: boolean;
  disabled?: boolean;
}

export function Button({ label, onPress, secondary, disabled }: ButtonProps) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        secondary
          ? { backgroundColor: 'transparent', borderColor: t.primary, borderWidth: 1.5 }
          : { backgroundColor: t.primary },
        { opacity: disabled ? 0.5 : pressed ? 0.85 : 1 },
      ]}
    >
      <Text style={[styles.buttonText, { color: secondary ? t.primary : t.onPrimary }]}>{label}</Text>
    </Pressable>
  );
}

interface NumberFieldProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}

export function NumberField({ label, value, onChange, placeholder }: NumberFieldProps) {
  const t = useTheme();
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: t.text }]}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={(v) => onChange(v.replace(/[^0-9.]/g, ''))}
        keyboardType="numeric"
        inputMode="numeric"
        placeholder={placeholder}
        placeholderTextColor={t.muted}
        maxLength={5}
        style={[styles.input, { color: t.text, borderColor: t.border, backgroundColor: t.card }]}
      />
    </View>
  );
}

export function CheckRow({ label, checked, onToggle }: { label: string; checked: boolean; onToggle: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      onPress={onToggle}
      style={[styles.checkRow, { borderColor: t.border, backgroundColor: t.card }]}
    >
      <View style={[styles.box, { borderColor: t.primary, backgroundColor: checked ? t.primary : 'transparent' }]}>
        {checked ? <Text style={{ color: t.onPrimary, fontWeight: '700' }}>✓</Text> : null}
      </View>
      <Text style={[styles.body, { color: t.text, flex: 1 }]}>{label}</Text>
    </Pressable>
  );
}

interface SegmentedChoiceProps {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
  /** A smaller toggle for a side panel. */
  compact?: boolean;
  /** Keep the label for screen readers but do not show it, when something else already names the control. */
  hideLabel?: boolean;
}

/** A row of mutually exclusive choices, such as "Percentage" or "Conceptions and cycles". */
export function SegmentedChoice({ label, value, options, onChange, compact, hideLabel }: SegmentedChoiceProps) {
  const t = useTheme();
  return (
    <View style={styles.field}>
      {hideLabel ? null : <Text style={[styles.label, { color: t.text }]}>{label}</Text>}
      <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.segments}>
        {options.map((o) => {
          const selected = o.value === value;
          return (
            <Pressable
              key={o.value}
              accessibilityRole="radio"
              accessibilityState={{ selected, checked: selected }}
              onPress={() => onChange(o.value)}
              style={[
                styles.segment,
                compact ? styles.segmentCompact : null,
                { borderColor: t.primary, backgroundColor: selected ? t.primary : 'transparent' },
              ]}
            >
              <Text style={[styles.segmentText, compact ? styles.segmentTextCompact : null, { color: selected ? t.onPrimary : t.primary }]}>
                {o.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function StatusBadge({ status }: { status: SourceStatus }) {
  const t = useTheme();
  const color = t.status[status];
  return (
    <View style={[styles.badge, { borderColor: color }]} accessible accessibilityLabel={`Evidence: ${STATUS_LABEL[status]}`}>
      <Text style={[styles.badgeText, { color }]}>{STATUS_LABEL[status]}</Text>
    </View>
  );
}

export function Bar({ value, label, color, trackColor }: { value: number; label: string; color?: string; trackColor?: string }) {
  const t = useTheme();
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(value) }}
      style={[styles.track, { backgroundColor: trackColor ?? t.track }]}
    >
      <View style={[styles.fill, { backgroundColor: color ?? t.primary, width: `${Math.max(0, Math.min(100, value))}%` }]} />
    </View>
  );
}

/** A label with its value at the right, and an optional smaller note under the label. */
export function Row({ label, value, note }: { label: string; value: string; note?: string }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.md, paddingVertical: 2 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ color: t.text, fontSize: 16 }}>{label}</Text>
        {note ? <Text style={{ color: t.muted, fontSize: 13 }}>{note}</Text> : null}
      </View>
      <Text style={{ color: t.text, fontSize: 16, fontWeight: '700' }}>{value}</Text>
    </View>
  );
}

export function Disclaimer() {
  return (
    <Body muted>
      These figures are estimates from population studies. They are not medical advice and cannot predict what will happen
      for one person. Talk to a doctor or midwife about your own situation.
    </Body>
  );
}

const styles = StyleSheet.create({
  screen: { padding: space.md, paddingBottom: space.xl * 2, alignItems: 'center' },
  column: { width: '100%', maxWidth: 640, gap: space.md },
  title: { fontSize: 26, fontWeight: '700', lineHeight: 32 },
  heading: { fontSize: 19, fontWeight: '700', lineHeight: 26, marginTop: space.sm },
  body: { fontSize: 16, lineHeight: 23 },
  card: { borderWidth: 1, borderRadius: 14, padding: space.md, gap: space.sm },
  button: { minHeight: 48, borderRadius: 12, paddingHorizontal: space.md, paddingVertical: 12, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontSize: 17, fontWeight: '600' },
  field: { gap: space.xs },
  label: { fontSize: 16, fontWeight: '600' },
  input: { minHeight: 48, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, fontSize: 18 },
  segments: { flexDirection: 'row', gap: space.sm },
  segment: { flex: 1, minHeight: 48, borderWidth: 1.5, borderRadius: 12, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' },
  segmentText: { fontSize: 15, fontWeight: '600', textAlign: 'center' },
  segmentCompact: { minHeight: 36, borderWidth: 1, borderRadius: 10, paddingHorizontal: 6 },
  segmentTextCompact: { fontSize: 14 },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderWidth: 1, borderRadius: 12, padding: 12, minHeight: 48 },
  box: { width: 24, height: 24, borderRadius: 6, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  badge: { alignSelf: 'flex-start', borderWidth: 1, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  badgeText: { fontSize: 12, fontWeight: '600' },
  track: { height: 10, borderRadius: 5, overflow: 'hidden' },
  fill: { height: 10, borderRadius: 5 },
});
