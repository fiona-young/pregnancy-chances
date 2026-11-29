import { createElement, useState } from 'react';
import { FlatList, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { space, useTheme } from './theme.ts';

export interface DropdownProps {
  label: string;
  value: number | null;
  options: readonly number[];
  placeholder: string;
  onChange: (value: number | null) => void;
  /** How to show an option. Defaults to the number. */
  format?: (n: number) => string;
  /** A smaller dropdown for a side panel. */
  compact?: boolean;
  /** Keep the label for screen readers but do not show it, when something else already names the control. */
  hideLabel?: boolean;
}

/** A dropdown that is a real <select> on the web and a list in a modal on iOS and Android. */
export function Dropdown(props: DropdownProps) {
  return Platform.OS === 'web' ? <WebSelect {...props} /> : <ModalSelect {...props} />;
}

function WebSelect({ label, value, options, placeholder, onChange, format = String, compact, hideLabel }: DropdownProps) {
  const t = useTheme();
  return (
    <View style={styles.field}>
      {hideLabel ? null : <Text style={[styles.label, compact ? styles.labelCompact : null, { color: t.text }]}>{label}</Text>}
      {createElement(
        'select',
        {
          'aria-label': label,
          value: value === null ? '' : String(value),
          onChange: (e: { target: { value: string } }) => onChange(e.target.value === '' ? null : Number(e.target.value)),
          style: {
            minHeight: compact ? 40 : 48,
            fontSize: compact ? 15 : 18,
            borderRadius: 10,
            border: `1px solid ${t.border}`,
            padding: '0 12px',
            backgroundColor: t.card,
            color: t.text,
          },
        },
        createElement('option', { value: '' }, placeholder),
        ...options.map((o) => createElement('option', { key: o, value: String(o) }, format(o))),
      )}
    </View>
  );
}

function ModalSelect({ label, value, options, placeholder, onChange, format = String, compact, hideLabel }: DropdownProps) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  const shown = value === null ? placeholder : format(value);
  return (
    <View style={styles.field}>
      {hideLabel ? null : <Text style={[styles.label, compact ? styles.labelCompact : null, { color: t.text }]}>{label}</Text>}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${shown}`}
        accessibilityHint="Opens a list to choose from"
        onPress={() => setOpen(true)}
        style={[styles.input, compact ? styles.inputCompact : null, { borderColor: t.border, backgroundColor: t.card }]}
      >
        <Text style={{ color: value === null ? t.muted : t.text, fontSize: compact ? 15 : 18 }}>{shown}</Text>
        <Text style={{ color: t.muted, fontSize: compact ? 15 : 18 }}>▾</Text>
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)} accessibilityLabel="Close the list">
          <View style={[styles.sheet, { backgroundColor: t.card, borderColor: t.border }]}>
            <Text accessibilityRole="header" style={[styles.sheetTitle, { color: t.text }]}>
              {label}
            </Text>
            <FlatList
              data={options}
              keyExtractor={(o) => String(o)}
              initialNumToRender={24}
              initialScrollIndex={value === null ? undefined : Math.max(0, options.indexOf(value) - 2)}
              getItemLayout={(_, index) => ({ length: ROW, offset: ROW * index, index })}
              renderItem={({ item }) => {
                const selected = item === value;
                return (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => {
                      onChange(item);
                      setOpen(false);
                    }}
                    style={[styles.row, { backgroundColor: selected ? t.primary : 'transparent' }]}
                  >
                    <Text style={{ fontSize: 18, color: selected ? t.onPrimary : t.text }}>{format(item)}</Text>
                  </Pressable>
                );
              }}
            />
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const ROW = 48;

const styles = StyleSheet.create({
  field: { gap: space.xs },
  label: { fontSize: 16, fontWeight: '600' },
  labelCompact: { fontSize: 13 },
  inputCompact: { minHeight: 40 },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: space.md },
  sheet: { borderWidth: 1, borderRadius: 14, maxHeight: '70%', paddingVertical: space.sm },
  sheetTitle: { fontSize: 18, fontWeight: '700', paddingHorizontal: space.md, paddingVertical: space.sm },
  row: { height: ROW, paddingHorizontal: space.md, justifyContent: 'center' },
});
