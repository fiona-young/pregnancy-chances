import { Platform, StyleSheet, Text, View } from 'react-native';
import type { Crumb } from '../flow/crumbs.ts';
import type { Page } from '../flow/route.ts';
import { space, useTheme } from './theme.ts';

/** The parts of a click that decide whether the browser should open the link itself (a new tab or window). */
interface ClickLike {
  button?: number;
  metaKey?: boolean;
  ctrlKey?: boolean;
  shiftKey?: boolean;
  altKey?: boolean;
  preventDefault?: () => void;
}

/**
 * The pages passed through on the way here, each a link back to it with the answers kept. On the web each crumb is a
 * real link (so "copy link address" and "open in a new tab" work); a plain click is handled in the app instead, so
 * the page does not reload. The last crumb is the page being shown.
 */
export function Breadcrumbs({ crumbs, onOpen }: { crumbs: Crumb[]; onOpen: (page: Page) => void }) {
  const t = useTheme();
  // A trail of one is just the page you are on.
  if (crumbs.length < 2) return null;
  return (
    <View accessibilityRole="navigation" accessibilityLabel="Breadcrumb" style={[styles.bar, { backgroundColor: t.card, borderColor: t.border }]}>
      <View accessibilityRole="list" style={styles.list}>
        {crumbs.map((c, i) => (
          <View key={c.page} accessibilityRole="listitem" style={styles.item}>
            {i > 0 ? (
              <Text aria-hidden style={[styles.separator, { color: t.muted }]}>
                ›
              </Text>
            ) : null}
            {c.current ? (
              <Text aria-current="page" style={[styles.crumb, styles.current, { color: t.text }]}>
                {c.label}
              </Text>
            ) : (
              <Text
                accessibilityRole="link"
                accessibilityHint="Goes back to this page"
                // The address is only on the web; the other platforms have no address bar.
                {...(Platform.OS === 'web' ? ({ href: c.href } as object) : {})}
                onPress={(e: ClickLike) => {
                  // Let a click meant to open a new tab or window go to the browser.
                  if (e && (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) return;
                  e?.preventDefault?.();
                  onOpen(c.page);
                }}
                style={[styles.crumb, styles.link, { color: t.primary }]}
              >
                {c.label}
              </Text>
            )}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { borderBottomWidth: 1, paddingHorizontal: space.md, paddingVertical: space.sm },
  list: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', rowGap: 2 },
  item: { flexDirection: 'row', alignItems: 'center' },
  separator: { fontSize: 16, marginHorizontal: 6 },
  crumb: { fontSize: 14, lineHeight: 22, paddingVertical: 4 },
  link: { textDecorationLine: 'underline' },
  current: { fontWeight: '700' },
});
