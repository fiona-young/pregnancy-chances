import { View } from 'react-native';
import { AdArea } from '../ads/AdArea.tsx';
import { MODEL_NOTES, SOURCES, STATUS_ORDER } from '../sources/register.ts';
import { Body, Button, Card, Heading, Screen, StatusBadge, Title } from '../ui/components.tsx';
import { STATUS_MEANING } from '../ui/format.ts';
import { space } from '../ui/theme.ts';

export function SourcesScreen({ onClose }: { onClose: () => void }) {
  return (
    <Screen>
      <Title>How these numbers were made</Title>
      <Body muted>Every figure carries a label showing how well it is supported.</Body>
      <Card>
        {STATUS_ORDER.map((s) => (
          <View key={s} style={{ gap: 4, marginBottom: space.sm }}>
            <StatusBadge status={s} />
            <Body>{STATUS_MEANING[s]}</Body>
          </View>
        ))}
      </Card>
      <Heading>Things to know</Heading>
      {MODEL_NOTES.map((n) => (
        <Body key={n}>{`• ${n}`}</Body>
      ))}
      <Heading>Sources</Heading>
      {SOURCES.map((s) => (
        <Card key={s.id}>
          <Body>{`${s.id}. ${s.citation}`}</Body>
          <Body muted>{s.identifier}</Body>
          <Body muted>{`Used for: ${s.usedFor}`}</Body>
        </Card>
      ))}
      <Body muted>
        Your answers stay on this device. Nothing is sent anywhere, and nothing is saved after you close the app.
      </Body>
      <AdArea page="sources" />
      <Button label="Close" onPress={onClose} />
    </Screen>
  );
}
