/**
 * Super Printer example app.
 *
 * @format
 */

import { useCallback, useEffect, useState } from 'react';
import { Button, ScrollView, StatusBar, StyleSheet, Text, useColorScheme } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { useSunmiPrinter, useSunmiPrinterDiscovery } from '@super-printer/sunmi/hooks';
import { SunmiPrinter } from '@super-printer/sunmi';

/**
 * The one-liner path: `SunmiPrinter.getDefaultPrinter()` awaits the print service instead of racing
 * it, so the button works even on the very first tap after a cold start. `useSunmiPrinter()` is only
 * here for the label — printing deliberately re-fetches the printer from the event handler, which is
 * free after the first call (it's cached).
 *
 * Keeping this mounted alongside `SunmiDiscoveryHooksDemo` is the point: the Sunmi SDK keeps a single
 * listener field and silently overwrites it, so two independent discovery consumers used to clobber
 * each other. They now share one native listener — if that ever regresses, the other demo's log line
 * freezes the moment this button is pressed.
 */
function SunmiDefaultPrinterDemo({ onLog }: { onLog: (line: string) => void }) {
  const { printer, error } = useSunmiPrinter();

  useEffect(() => {
    const errorSuffix = error ? ` — error (expected on iOS): ${error.message}` : '';
    onLog(`[useSunmiPrinter] printer: ${printer?.id ?? 'none'}${errorSuffix}`);
  }, [printer, error, onLog]);

  const printViaGetDefaultPrinter = async () => {
    try {
      // Rejects on iOS, and after `timeoutMs` if the print service never answers — hence the catch.
      const defaultPrinter = await SunmiPrinter.getDefaultPrinter();
      await defaultPrinter.transaction(async () => {
        await defaultPrinter.initLine({ align: 'center' });
        await defaultPrinter.printText('Hello from SunmiPrinter.getDefaultPrinter()');
        await defaultPrinter.feedAndCut();
      });
      onLog('getDefaultPrinter() receipt printed.');
    } catch (cause) {
      onLog(`getDefaultPrinter() error: ${(cause as Error).name}: ${(cause as Error).message}`);
    }
  };

  return (
    <>
      <Text style={styles.hookLabel}>@super-printer/sunmi useSunmiPrinter — {printer?.id ?? 'no printer yet'}</Text>
      <Button
        title="Print via SunmiPrinter.getDefaultPrinter()"
        onPress={() => void printViaGetDefaultPrinter()}
      />
    </>
  );
}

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

  return (
    <SafeAreaProvider>
      <StatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} />
      <SafeAreaView style={styles.container}>
        <Text style={styles.title}>Super Printer Example</Text>
        <Text style={styles.subtitle}>Smoke-tests @super-printer/sunmi.</Text>
        <Text style={styles.subtitle}>React Hooks (@super-printer/sunmi/hooks):</Text>
        <SunmiDefaultPrinterDemo onLog={appendLog} />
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
