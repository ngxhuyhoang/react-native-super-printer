/**
 * Super Printer example app.
 *
 * @format
 */

import { useState } from 'react';
import { Button, Platform, ScrollView, StatusBar, StyleSheet, Text, useColorScheme, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Printer } from '@super-printer/core';
import type { PrinterConnection } from '@super-printer/core';
import { SunmiConnection } from '@super-printer/sunmi';
import { SystemPrinter } from '@super-printer/system-print';
import { TcpPrinterConnection } from '@super-printer/tcp';
import { EscPosBuilder } from '@super-printer/escpos';
import { TsplBuilder } from '@super-printer/tspl';

/**
 * This in-memory fake exists only to prove, on-device, that the workspace
 * link + Metro resolution + Printer facade actually run — not to model a
 * real connection. See runTcpSmokeTest() below for a real transport.
 */
function createFakeConnection(onWrite: (data: Uint8Array) => void): PrinterConnection {
  let connected = false;
  return {
    type: 'tcp',
    async connect() {
      connected = true;
    },
    async disconnect() {
      connected = false;
    },
    isConnected() {
      return connected;
    },
    async write(data) {
      onWrite(data);
    },
    onDisconnect() {
      return () => {};
    },
  };
}

function App() {
  const isDarkMode = useColorScheme() === 'dark';
  const [log, setLog] = useState<string[]>([]);

  const runSmokeTest = async () => {
    const entries: string[] = [];
    const connection = createFakeConnection((data) => {
      entries.push(`write() ${data.length} byte(s): [${Array.from(data).join(', ')}]`);
    });
    const printer = new Printer(connection);

    entries.push(`connected: ${printer.isConnected()}`);
    await printer.connect();
    entries.push(`connected: ${printer.isConnected()}`);
    await printer.write(new Uint8Array([0x1b, 0x40])); // ESC @
    await printer.disconnect();
    entries.push(`connected: ${printer.isConnected()}`);

    setLog(entries);
  };

  const runSunmiSmokeTest = async () => {
    const entries: string[] = [];
    entries.push(`platform: ${Platform.OS}`);
    try {
      const connection = new SunmiConnection({ mode: 'escpos' });
      const printer = new Printer(connection);
      entries.push(`connected: ${printer.isConnected()}`);
      await printer.connect();
      entries.push(`connected: ${printer.isConnected()}`);
      await printer.disconnect();
      entries.push(`connected: ${printer.isConnected()}`);
    } catch (error) {
      // Expected on iOS: PlatformNotSupportedError, thrown synchronously —
      // @super-printer/sunmi wraps Sunmi's Android-only PrinterX SDK.
      entries.push(`error (expected on iOS): ${(error as Error).name}: ${(error as Error).message}`);
    }
    setLog(entries);
  };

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

  const runTcpSmokeTest = async () => {
    const entries: string[] = [];
    entries.push(`platform: ${Platform.OS}`);
    // Android emulator reaches the host machine via 10.0.2.2; iOS Simulator shares the host's
    // network namespace, so 127.0.0.1 reaches it directly. Run
    // `node example/scripts/fake-printer-server.js` on the host before tapping this button.
    const host = Platform.OS === 'android' ? '10.0.2.2' : '127.0.0.1';
    try {
      const connection = new TcpPrinterConnection({ host, port: 9100 });
      const printer = new Printer(connection);
      entries.push(`connecting to ${host}:9100 ...`);
      await printer.connect();
      entries.push(`connected: ${printer.isConnected()}`);
      const escposBytes = new EscPosBuilder().init().line('Hello from @super-printer/tcp').build();
      await printer.write(escposBytes);
      entries.push(`wrote ${escposBytes.length} ESC/POS byte(s) — check fake-printer-server console for the hex dump`);
      const tsplBytes = new TsplBuilder()
        .size(40, 30)
        .gap(2, 0)
        .cls()
        .text(10, 10, 'Hello from @super-printer/tspl')
        .print(1, 1)
        .build();
      await printer.write(tsplBytes);
      entries.push(`wrote ${tsplBytes.length} TSPL byte(s) — check fake-printer-server console for the hex dump`);
      await printer.disconnect();
      entries.push(`connected: ${printer.isConnected()}`);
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
        <Text style={styles.subtitle}>
          Smoke-tests @super-printer/core's Printer facade against an in-memory fake connection.
        </Text>
        <Button title="Run @super-printer/core smoke test" onPress={() => void runSmokeTest()} />
        <Button title="Run @super-printer/sunmi smoke test" onPress={() => void runSunmiSmokeTest()} />
        <Button title="Run @super-printer/system-print smoke test" onPress={() => void runSystemPrintSmokeTest()} />
        <Button title="Run @super-printer/tcp smoke test" onPress={() => void runTcpSmokeTest()} />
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
