import { useEffect, useRef } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import type { Page } from '../flow/route.ts';
import { Body, Button, Card, Heading } from '../ui/components.tsx';
import { space, useTheme } from '../ui/theme.ts';
import { showAdvert } from './adsense.ts';
import { ADS } from './config.ts';
import { useAdConsent } from './consent.ts';
import { adState } from './state.ts';

/**
 * Where an advert goes, if adverts are on: one place at the bottom of a page that holds nothing about the person.
 *
 * - Adverts off (the default), a page that is not allowed one, or any platform but the web: nothing at all.
 * - Not chosen yet: a card asking, with two buttons of the same weight. Nothing from an ad network is loaded.
 * - Allowed: one advert that is not personalised, labelled "Advert", with an "Ad choices" button to change the choice.
 * - Declined: no advert, and an "Ad choices" button.
 *
 * The iOS and Android apps have no adverts yet: they need Google's mobile ads SDK, which changes what the app
 * must declare to the stores. See docs/ads.md.
 */
export function AdArea({ page }: { page: Page }) {
  const t = useTheme();
  const [consent, setConsent] = useAdConsent();
  const state = Platform.OS === 'web' ? adState(ADS, page, consent) : 'off';
  // On the web the View is a real page element, which is where the advert goes; anywhere else this stays empty.
  const host = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (state !== 'show') return;
    const node = host.current;
    if (typeof HTMLElement === 'undefined' || !(node instanceof HTMLElement)) return;
    return showAdvert(node, ADS);
  }, [state]);

  if (state === 'off') return null;

  if (state === 'ask') {
    return (
      <Card>
        <Heading>Adverts</Heading>
        <Body>
          This app can show an advert to help cover its costs. The advert is not personalised: it does not use anything
          you enter here, and your answers never leave this device. Showing it still connects to Google, which may store
          or read cookies or similar data on this device.
        </Body>
        <Body muted>Your choice is kept on this device. You can change it at any time with Ad choices.</Body>
        {ADS.privacyUrl ? (
          <Text
            accessibilityRole="link"
            {...({ href: ADS.privacyUrl, hrefAttrs: { target: '_blank', rel: 'noopener noreferrer' } } as object)}
            style={{ color: t.primary, textDecorationLine: 'underline', fontSize: 16, lineHeight: 24 }}
          >
            Privacy policy
          </Text>
        ) : null}
        <Button label="Allow adverts" onPress={() => setConsent('allowed')} />
        <Button label="No adverts" onPress={() => setConsent('declined')} />
      </Card>
    );
  }

  return (
    <View style={{ gap: space.sm }}>
      {state === 'show' ? (
        <>
          <Text style={{ color: t.muted, fontSize: 13, lineHeight: 18 }}>Advert</Text>
          <View
            ref={(node) => {
              host.current = node as unknown as HTMLElement | null;
            }}
            accessibilityLabel="Advert"
            style={{ minHeight: 120 }}
          />
        </>
      ) : null}
      <Pressable accessibilityRole="button" onPress={() => setConsent('unset')} style={{ paddingVertical: space.sm }}>
        <Text style={{ color: t.primary, textDecorationLine: 'underline', fontSize: 14, lineHeight: 20 }}>Ad choices</Text>
      </Pressable>
    </View>
  );
}
