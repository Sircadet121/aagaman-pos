import React from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { type Docket, type PaperWidth, colsFor } from '../lib/dockets';

const MONO = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'Menlo, Consolas, "DejaVu Sans Mono", "Liberation Mono", monospace' });

/** Draws a docket the way the thermal printer will: same line breaks, big/bold/inverted text, paper width. */
export function DocketPreview({ docket, width = 80, scale = 1 }: { docket: Docket; width?: PaperWidth; scale?: number }) {
  const cols = colsFor(width);
  const fs = 11 * scale; // character size
  const charW = fs * 0.66; // monospace glyph width (with a little slack so lines never wrap)
  const paperW = cols * charW + 28 * scale;

  return (
    <View style={[s.paper, { width: paperW, padding: 14 * scale }]}>
      {docket.lines.map((l, i) => {
        if (l.rule) {
          return (
            <Text key={i} style={[s.mono, { fontSize: fs, lineHeight: fs * 1.35, fontFamily: MONO }]} numberOfLines={1}>
              {l.rule.repeat(cols)}
            </Text>
          );
        }
        if (l.feed) return <View key={i} style={{ height: fs * 1.2 }} />;
        const big = !!l.big;
        const tall = !!l.tall;
        const size = big ? fs * 2 : fs;
        return (
          <View key={i} style={{ alignItems: l.align === 'center' ? 'center' : l.align === 'right' ? 'flex-end' : 'flex-start' }}>
            <Text
              style={[
                s.mono,
                {
                  fontFamily: MONO,
                  fontSize: size,
                  lineHeight: (big || tall ? fs * 2 : fs) * 1.3,
                  fontWeight: l.bold || big || tall ? '800' : '400',
                  transform: tall && !big ? [{ scaleY: 1.7 }] : undefined,
                  marginVertical: tall && !big ? fs * 0.25 : 0,
                },
                l.invert && s.invert,
              ]}
            >
              {l.text}
            </Text>
          </View>
        );
      })}
      <View style={s.tear} />
    </View>
  );
}

const s = StyleSheet.create({
  paper: {
    backgroundColor: '#FFFEFA',
    borderRadius: 4,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
    alignSelf: 'center',
  },
  mono: { color: '#111' },
  invert: { backgroundColor: '#111', color: '#fff', paddingHorizontal: 4 },
  tear: { height: 10, marginTop: 10, borderTopWidth: 2, borderStyle: 'dashed', borderColor: '#C9C9C9' },
});
