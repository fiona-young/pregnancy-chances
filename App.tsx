import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { Text, View, useWindowDimensions } from 'react-native';
import { crumbs } from './src/flow/crumbs.ts';
import { answer, back, goTo, revise, rewindTo, start } from './src/flow/machine.ts';
import type { Answer, FlowState, StepId } from './src/flow/machine.ts';
import type { Page } from './src/flow/route.ts';
import { ChoicesPanel } from './src/screens/choices.tsx';
import { ExploreScreen } from './src/screens/explore.tsx';
import { Question } from './src/screens/questions.tsx';
import { ChancesScreen, BirthSharesScreen, TryingScreen } from './src/screens/results.tsx';
import { SourcesScreen } from './src/screens/sources.tsx';
import { Breadcrumbs } from './src/ui/Breadcrumbs.tsx';
import { space, useTheme } from './src/ui/theme.ts';
import { pageFromAddress, useHashRoute } from './src/ui/useHashRoute.ts';

/** From this width the choices sit in a panel down the left; below it they fold away under a bar at the top. */
const WIDE_FROM = 900;

/**
 * Nothing is stored: answers live in memory only and are gone when the app closes.
 * There are no accounts and no network calls.
 * On the web each page has an address such as "#/age" (see src/flow/route.ts). It names the page only and never
 * holds an answer, so a link opened where the answers are not held starts at the first question.
 */
export default function App() {
  const t = useTheme();
  const { width } = useWindowDimensions();
  const wide = width >= WIDE_FROM;
  // A link straight to exploring the data needs no answers, so it can open there.
  const [state, setState] = useState<FlowState>(() => (pageFromAddress() === 'explore' ? (goTo(start(), 'explore') ?? start()) : start()));
  // Counts changes made from the panel, so a question shown again starts from its remembered answers.
  const [revision, setRevision] = useState(0);
  // A link straight to the sources screen needs no answers, so it can be shown on opening.
  const [showSources, setShowSources] = useState(() => pageFromAddress() === 'sources');
  // Said when a link or the browser's Forward button asked for a page that the answers held cannot show.
  const [notice, setNotice] = useState<string | null>(null);

  // The latest state, so the browser's Back and Forward buttons are answered from what is held now.
  const latest = useRef(state);
  latest.current = state;

  const onAnswer = (a: Answer): string | null => {
    const r = answer(state, a);
    if (!r.ok) return r.error;
    setState(r.state);
    return null;
  };
  const onBack = () => setState((s) => back(s));
  const onRestart = () => setState(start());
  // Change an earlier choice and carry on from there. Nothing changes if the new answer is not accepted.
  const onRevise = (a: Answer): string | null => {
    const r = revise(state, a);
    if (!r.ok) return r.error;
    setState(r.state);
    setRevision((n) => n + 1);
    return null;
  };
  // Go back to the screen of an earlier question, with every answer kept.
  const onOpen = (step: StepId) => {
    setState((s) => rewindTo(s, step));
    setRevision((n) => n + 1);
    setShowSources(false);
  };
  // Show a page named by a breadcrumb or an address. False when the answers held cannot show it.
  const open = (target: Page): boolean => {
    if (target === 'sources') {
      setShowSources(true);
      return true;
    }
    const next = goTo(latest.current, target);
    if (!next) return false;
    setState(next);
    setRevision((n) => n + 1);
    setShowSources(false);
    return true;
  };

  const current: Page = showSources ? 'sources' : state.step;
  useHashRoute({
    current,
    open,
    onMissed: (atStart) =>
      setNotice(
        atStart
          ? 'That link opens a page that needs earlier answers. Answers are never saved or put in a link, so you are at the first question.'
          : 'That page cannot be shown from here, because the pages before it have not been completed, so you stayed on this page.',
      ),
  });
  // A notice goes away once another page is shown.
  const shown = useRef(current);
  useEffect(() => {
    if (shown.current !== current) {
      shown.current = current;
      setNotice(null);
    }
  }, [current]);

  const common = { state, onBack, onRestart, onSources: () => setShowSources(true) };

  let screen;
  if (showSources) {
    screen = <SourcesScreen onClose={() => setShowSources(false)} />;
  } else {
    switch (state.step) {
      case 'chances':
        screen = <ChancesScreen {...common} />;
        break;
      case 'explore':
        screen = <ExploreScreen {...common} />;
        break;
      case 'resultsTrying':
        // Keyed by the number of changes made from the panel, so a new age or choice starts again from the standard
        // rate and the usual age to compare with, rather than keeping what was typed for the old answers.
        screen = <TryingScreen key={`trying-${revision}`} {...common} />;
        break;
      case 'birthShares':
        screen = (
          // Keyed so a change made from the panel (a new age for him) starts again from the suggested age for her.
          <BirthSharesScreen
            key={`birth-${state.history.length}-${revision}`}
            {...common}
            onContinue={(femaleAge) => onAnswer({ step: 'birthShares', femaleAge })}
          />
        );
        break;
      default:
        // Remount each question so its form fields start from the remembered answers.
        screen = (
          <Question key={`${state.step}-${state.history.length}-${revision}`} state={state} onAnswer={onAnswer} onBack={onBack} />
        );
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: t.bg, flexDirection: wide ? 'row' : 'column' }}>
      {showSources ? null : <ChoicesPanel state={state} wide={wide} onRevise={onRevise} onOpen={onOpen} />}
      <View style={{ flex: 1 }}>
        <Breadcrumbs crumbs={crumbs(state, showSources)} onOpen={open} />
        {notice ? (
          <View accessibilityRole="alert" style={{ padding: space.md, backgroundColor: t.card, borderBottomWidth: 1, borderColor: t.border }}>
            <Text style={{ color: t.text, fontSize: 14, lineHeight: 20 }}>{notice}</Text>
          </View>
        ) : null}
        {screen}
      </View>
      <StatusBar style="auto" />
    </View>
  );
}
