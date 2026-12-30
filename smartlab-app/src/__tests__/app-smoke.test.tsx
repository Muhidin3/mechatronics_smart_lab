/**
 * Smoke tests: render the real app (all routes, the built-in mock server) and walk through the
 * main flows the way a lab assistant and a student would, typing codes instead of using the
 * camera. They catch screens that crash on render or during navigation.
 *
 * The mock server keeps its data for the whole file, so the tests run in order.
 */
import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { queryClient } from '@/lib/query';

jest.mock('@react-native-community/netinfo', () =>
  jest.requireActual('@react-native-community/netinfo/jest/netinfo-mock.js'),);

// No camera in Jest: behave like a phone where camera access was not granted yet.
jest.mock('expo-camera', () => ({
  CameraView: () => null,
  useCameraPermissions: () => [{ granted: false, canAskAgain: true }, jest.fn()],
}));

jest.mock('expo-secure-store', () => {
  const store = new Map<string, string>();
  return {
    getItemAsync: async (k: string) => store.get(k) ?? null,
    setItemAsync: async (k: string, v: string) => void store.set(k, v),
    deleteItemAsync: async (k: string) => void store.delete(k),
  };
});

jest.setTimeout(60_000);
const wait = { timeout: 5000 };

/** Types a code with the "Type code instead" fallback of the scanner on the current screen. */
async function typeCode(code: string) {
  const open = screen.queryByText('Type code instead');
  if (open) fireEvent.press(open);
  await typeInto(await screen.findByLabelText('Type the code', {}, wait), code);
  fireEvent.press(screen.getByText('Use this code'));
}

/** renderRouter turns on fake timers; the mock server needs real ones for its simulated latency. */
async function start() {
  await renderRouter('./src/app', { initialUrl: '/' });
  jest.useRealTimers();
}

/** Types into a field and lets React commit the update before the next step. */
type Element = ReturnType<typeof screen.getByText>;

async function typeInto(el: Element, text: string) {
  fireEvent.changeText(el, text);
  await waitFor(() => expect(el.props.value).toBe(text), wait);
}

async function go(path: string) {
  await act(async () => router.navigate(path as never));
}

afterAll(() => queryClient.clear());

const button = (name: string | RegExp) => screen.getByRole('button', { name });

describe('app smoke test', () => {
  it('checks names and the exact AAU domain locally', async () => {
    await start();
    fireEvent.press(await screen.findByRole('button', { name: 'Register' }, wait));
    fireEvent.press(await screen.findByRole('button', { name: 'Continue' }, wait));
    await screen.findByText('Enter your first name.', {}, wait);
    expect(screen.getByText('Enter your last name.')).toBeTruthy();
    await typeInto(screen.getByLabelText('First name'), 'Abebe');
    await typeInto(screen.getByLabelText('Last name'), 'Kebede');
    for (const email of ['@aau.edu.et', 'a@sub.aau.edu.et', 'a@aau.edu.et.org', 'a@@aau.edu.et']) {
      await typeInto(screen.getByLabelText('University email'), email);
      expect(screen.getByText('Enter a valid email ending in @aau.edu.et.')).toBeTruthy();
    }
    await typeInto(screen.getByLabelText('University email'), 'student@AAU.EDU.ET');
    for (const id of ['', 'UG/3290/12', 'UGR-3290-12', 'UGR/329/12', 'UGR/3290/123']) {
      await typeInto(screen.getByLabelText('Student ID'), id);
      expect(screen.getByText(/Use 3 letters/)).toBeTruthy();
      expect(screen.queryByText(/No account was created/)).toBeNull();
    }
    await typeInto(screen.getByLabelText('Student ID'), 'abc/0042/19');
    await screen.findByText(/No account was created/, {}, wait);
  });

  it('validates recovery email without sending mail', async () => {
    await start();
    fireEvent.press(await screen.findByRole('button', { name: 'Forgot password?' }, wait));
    fireEvent.press(await screen.findByRole('button', { name: 'Continue' }, wait));
    await screen.findByText('Enter a valid email address.', {}, wait);
    await typeInto(screen.getByLabelText('Email'), 'staff@example.org');
    await screen.findByText(/No email was sent/, {}, wait);
  });

  it('runs the lab assistant flows end to end', async () => {
    await start();

    // Sign in
    await screen.findByText('Lab equipment lending · AAU', {}, wait);
    await typeInto(screen.getByLabelText('Email'), 'assistant@aau.edu.et');
    await typeInto(screen.getByLabelText('Password'), 'smartlab');
    fireEvent.press(button('Sign in'));
    await screen.findByText('Register student', {}, wait);
    await screen.findByText('1 overdue loan', {}, wait);
    await screen.findByText('No pending requests', {}, wait);
    expect(screen.getByText('6')).toBeTruthy();

    // Blocked student
    fireEvent.press(screen.getByText('Checkout'));
    await screen.findByText('Camera access is needed to scan QR codes', {}, wait);
    await typeCode('UGR/2345/15');
    await screen.findByText('Blocked: Hana Tesfaye has unreturned items', {}, wait);

    // Checkout: one labelled item + 3 LEDs
    await typeCode('UGR/1234/15');
    await screen.findByText('Abebe Kebede', {}, wait);
    await typeCode('ESP32-0001');
    await screen.findByText('Added ESP32 DevKit V1 ESP32-0001', {}, wait);
    await typeCode('ESP32-0001');
    await screen.findByText('ESP32-0001 is already in the list.', {}, wait);
    await typeCode('ARD-0001');
    await screen.findByText('Arduino Uno R3 ARD-0001 is already on loan.', {}, wait);

    fireEvent.press(button('Cancel checkout'));
    fireEvent.press(await screen.findByRole('button', { name: 'Keep cart' }, wait));
    await screen.findByText('Cancel checkout', {}, wait);
    fireEvent.press(button('Add small items'));
    await screen.findByPlaceholderText('LED, jumper, resistor…', {}, wait);
    await screen.findAllByLabelText('Increase', {}, wait);
    await screen.findAllByText('LED 5 mm red', {}, wait);
    for (let i = 1; i <= 3; i++) {
      fireEvent.press(screen.getAllByLabelText('Increase')[0]);
      await screen.findByText(String(i), {}, wait);
    }
    fireEvent.press(button('Done'));
    fireEvent.press(await screen.findByRole('button', { name: 'Continue (2)' }, wait));
    await screen.findByText(/^Return by /, {}, wait);
    fireEvent.press(await screen.findByRole('button', { name: 'Confirm checkout' }, wait));
    await screen.findByText('Checked out 2 items to Abebe Kebede', {}, wait);
    fireEvent.press(button('Next student'));
    await waitFor(() => expect(screen.queryByText('Next student')).toBeNull(), wait);

    // The picker now lists the LEDs first, marked as recent
    await screen.findByText('Register student', {}, wait);

    // Return with a damaged item
    fireEvent.press(screen.getByText('Return'));
    await screen.findByText('Camera access is needed to scan QR codes', {}, wait);
    await typeCode('UGR/2345/15');
    await screen.findByText('Returning for', {}, wait);
    await typeCode('ESP32-0002');
    await screen.findByText('ESP32-0002 was not borrowed by this student.', {}, wait);
    await typeCode('ARD-0001');
    await screen.findByText('ARD-0001 returned', {}, wait);
    fireEvent.press(screen.getAllByText('Damaged')[0]);
    await typeInto(await screen.findByLabelText('What is damaged? (optional)', {}, wait), 'Bent pins');
    fireEvent.press(button('Confirm return (6)'));
    await screen.findByText('All items returned by Hana Tesfaye', {}, wait);
    fireEvent.press(button('Next student'));
    await waitFor(() => expect(screen.queryByText('Next student')).toBeNull(), wait);
    await screen.findByText('Register student', {}, wait);

    await screen.findByText('No overdue loans', {}, wait);
    expect(screen.getByText('4')).toBeTruthy();

    // Item detail shows who holds what
    await go('/items');
    const equipment = await screen.findByLabelText('Find equipment', {}, wait);
    await typeInto(equipment, 'microcontrollers esp32');
    await screen.findByLabelText(/^ESP32 DevKit V1/, {}, wait);
    expect(screen.queryByLabelText(/^Arduino Uno/)).toBeNull();
    await fireEvent.press(screen.getByRole('checkbox'));
    await typeInto(equipment, 'missing equipment');
    await fireEvent.press(await screen.findByRole('button', { name: 'Reset search and filters' }, wait));
    await waitFor(() => expect(screen.getByLabelText('Find equipment').props.value).toBe(''), wait);
    expect(screen.getByRole('checkbox').props.accessibilityState.checked).toBe(false);
    fireEvent.press(await screen.findByLabelText(/^ESP32 DevKit V1/, {}, wait));
    await screen.findByText('Borrowed by', {}, wait);
    await screen.findAllByText('Abebe Kebede', {}, wait);
    await screen.findByText('Units', {}, wait);

    // Loans list
    await go('/loans');
    await screen.findAllByText('UGR/1234/15', {}, wait);

    const loan = await screen.findByLabelText('Find a loan', {}, wait);
    await typeInto(loan, 'not-a-borrower');
    await screen.findByText('No matching loans', {}, wait);
    await typeInto(loan, 'abebe ESP320001');
    await screen.findAllByText('UGR/1234/15', {}, wait);
    await fireEvent.press(button('Clear search'));
    await waitFor(() => expect(screen.getByLabelText('Find a loan').props.value).toBe(''), wait);

    // Register a new student
    await go('/counter');
    fireEvent.press(await screen.findByText('Register student', {}, wait));
    await screen.findByText('Camera access is needed to scan QR codes', {}, wait);
    await typeCode('UGR/7777/15');
    await typeInto(await screen.findByLabelText('Full name', {}, wait), 'Selam Getachew');
    await typeInto(screen.getByLabelText('University email'), 'selam@gmail.com');
    fireEvent.press(button('Register'));
    await screen.findByText('Use the university email (@aau.edu.et)', {}, wait);
    await typeInto(screen.getByLabelText('University email'), 'selam.getachew@aau.edu.et');
    fireEvent.press(button('Register'));
    await screen.findByText('Selam Getachew is registered', {}, wait);
    fireEvent.press(button('Done'));
    await waitFor(() => expect(screen.queryByText('Selam Getachew is registered')).toBeNull(), wait);

    // Sign out
    await go('/account');
    fireEvent.press(await screen.findByRole('button', { name: 'Sign out' }, wait));
    await screen.findByText('Lab equipment lending · AAU', {}, wait);
  });

  it('runs the student flows', async () => {
    await start();
    await screen.findByText('Lab equipment lending · AAU', {}, wait);

    expect(screen.queryByRole('tab', { name: 'Student' })).toBeNull();
    expect(screen.queryByRole('tab', { name: 'Lab assistant' })).toBeNull();
    await typeInto(screen.getByLabelText('Email'), 'abebe.kebede@aau.edu.et');
    await typeInto(screen.getByLabelText('Password'), '999999');
    fireEvent.press(button('Sign in'));
    await screen.findByText('That code is wrong or has expired.', {}, wait);
    await typeInto(screen.getByLabelText('Password'), '123456');
    fireEvent.press(button('Sign in'));

    await screen.findByText('Borrowed now', {}, wait);
    await screen.findByText('ESP32 DevKit V1', {}, wait);
    await screen.findByText('ESP32-0001', {}, wait);

    await go('/availability');
    fireEvent.press(await screen.findByLabelText(/^Arduino Uno R3/, {}, wait));
    await screen.findByText('Units', {}, wait);
    // Students never see who has an item.
    expect(screen.queryByText('Borrowed by')).toBeNull();

    await go('/profile');
    fireEvent.press(await screen.findByRole('button', { name: 'Sign out' }, wait));
    await screen.findByText('Lab equipment lending · AAU', {}, wait);
  });

  it('fills credentials without submitting and routes a team request to staff', async () => {
    await start();
    fireEvent.press(await screen.findByLabelText('Fill Dawit Alemu', {}, wait));
    await waitFor(() => expect(screen.getByLabelText('Email').props.value).toBe('dawit.alemu@aau.edu.et'));
    expect(screen.getByLabelText('Password').props.value).toBe('123456');
    fireEvent.press(button('Sign in'));
    await screen.findByText('Lab requests', {}, wait);
    await go('/requests');
    fireEvent.press(await screen.findByRole('button', { name: 'New request' }, wait));
    await typeInto(await screen.findByLabelText('Project title', {}, wait), 'Motion tracker');
    await typeInto(screen.getByLabelText('Concept note'), 'Measure distance with sensors.');
    await typeInto(screen.getByLabelText('Group members'), 'Abebe Kebede');
    await screen.findAllByText('Arduino Uno R3', {}, wait);
    fireEvent.press(screen.getAllByLabelText('Increase')[0]);
    await screen.findByText(/^1 × /, {}, wait);
    fireEvent.press(button('Submit for review'));
    await screen.findByText('Motion tracker', {}, wait);
    await go('/profile');
    fireEvent.press(await screen.findByText('Sign out', {}, wait));
    fireEvent.press(await screen.findByLabelText('Fill Lab assistant', {}, wait));
    await waitFor(() => expect(screen.getByLabelText('Password').props.value).toBe('smartlab'));
    fireEvent.press(button('Sign in'));
    await screen.findByText('Register student', {}, wait);
    await go('/reviews');
    fireEvent.press(await screen.findByText('Motion tracker', {}, wait));
    await screen.findByText('Measure distance with sensors.', {}, wait);
    fireEvent.press(button('Approve'));
    await screen.findByText('Approved', {}, wait);
    await go('/account');
    fireEvent.press(await screen.findByText('Sign out', {}, wait));
    await screen.findByText('Test accounts', {}, wait);
  });
});
