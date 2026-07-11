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

/**
 * No real transport is wired up yet (see @super-printer/tcp, /ble, ...).
 * This in-memory fake exists only to prove, on-device, that the workspace
 * link + Metro resolution + Printer facade actually run — not to model a
 * real connection.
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
