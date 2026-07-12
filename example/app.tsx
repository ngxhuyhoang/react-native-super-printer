/**
 * Super Printer example app.
 *
 * @format
 */

import { useCallback, useEffect, useState } from 'react';
import { Button, Platform, ScrollView, StatusBar, StyleSheet, Text, useColorScheme } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { useSunmiPrinterDiscovery } from '@super-printer/sunmi/hooks';
import type { SunmiPrinter } from '@super-printer/sunmi';
import { SystemPrinter } from '@super-printer/system-print';

/**
 * Always-on reactive state — no button needed to "start" discovery. Sending print bytes is gated
 * behind a button press using the already-discovered `defaultPrinter`, not fired inside the
 * discovery callback itself — that callback can run more than once as Sunmi devices push updates,
 * so printing directly inside it would re-print on every update instead of once.
 */
function SunmiDiscoveryHooksDemo({ onLog }: { onLog: (line: string) => void }) {
  const { defaultPrinter, printers, error } = useSunmiPrinterDiscovery();

  useEffect(() => {
    const errorSuffix = error ? ` — error (expected on iOS): ${error.message}` : '';
    onLog(
      `[useSunmiPrinterDiscovery] default: ${defaultPrinter?.id ?? 'none'}, count: ${printers.length}${errorSuffix}`,
    );
  }, [defaultPrinter, printers, error, onLog]);

  const printSunmiTestReceipt = async (printer: SunmiPrinter) => {
    try {
      await printer.transaction(async () => {
        await printer.initLine({ align: 'center' });
        await printer.printText('Hello from @super-printer/sunmi');
        await printer.feedAndCut();
      });
      onLog('Sunmi test receipt printed.');
    } catch (error) {
      onLog(`Sunmi print error: ${(error as Error).name}: ${(error as Error).message}`);
    }
  };

  return (
    <>
      <Text style={styles.hookLabel}>
        @super-printer/sunmi/hooks useSunmiPrinterDiscovery — {printers.length} printer(s)
      </Text>
      <Button
        title="Print test receipt on default Sunmi printer"
        onPress={() => void printSunmiTestReceipt(defaultPrinter!)}
        disabled={!defaultPrinter}
      />
    </>
  );
}

function App() {
  const isDarkMode = useColorScheme() === 'dark';
  const [log, setLog] = useState<string[]>([]);
  const appendLog = useCallback((line: string) => setLog(prev => [...prev, line]), []);

  const runSystemPrintSmokeTest = async () => {
    const entries: string[] = [];
    entries.push(`platform: ${Platform.OS}`);
    try {
      await SystemPrinter.printHtml('<h1>Hello from @super-printer/system-print</h1><p>Smoke test.</p>');
      entries.push('printHtml resolved: the OS print sheet/dialog was presented.');
    } catch (error) {
      entries.push(`error: ${(error as Error).name}: ${(error as Error).message}`);
    }
    setLog(entries);
  };

  return (
    <SafeAreaProvider>
      <StatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} />
      <SafeAreaView style={styles.container}>
        <Text style={styles.title}>Super Printer Example</Text>
        <Text style={styles.subtitle}>Smoke-tests @super-printer/sunmi and @super-printer/system-print.</Text>
        <Button title="Run @super-printer/system-print smoke test" onPress={() => void runSystemPrintSmokeTest()} />
        <Text style={styles.subtitle}>React Hooks (@super-printer/sunmi/hooks):</Text>
        <SunmiDiscoveryHooksDemo onLog={appendLog} />
        <ScrollView style={styles.log}>
          {log.map((entry, i) => (
            <Text key={i} style={styles.logEntry}>
              {entry}
            </Text>
          ))}
        </ScrollView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
    gap: 12,
  },
  title: {
    fontSize: 20,
    fontWeight: '600',
  },
  subtitle: {
    opacity: 0.7,
  },
  hookLabel: {
    fontSize: 13,
  },
  log: {
    flex: 1,
    marginTop: 8,
  },
  logEntry: {
    fontFamily: 'Menlo, monospace',
    fontSize: 13,
    marginBottom: 4,
  },
});

export default App;
