const mockInitializeSDK = jest.fn();
const mockSettingsInitializeSDK = jest.fn();
const mockLogEvent = jest.fn();
const mockGetConstants = jest.fn();

jest.mock('react-native', () => ({
  NativeModules: {
    FBSettings: { initializeSDK: mockInitializeSDK },
    FBAppEventsLogger: { getConstants: mockGetConstants },
  },
  Platform: { OS: 'android' },
  LogBox: { ignoreLogs: jest.fn() },
}));

jest.mock('react-native-fbsdk-next/lib/commonjs/FBSettings', () => {
  if (mockInitializeSDK.mock.calls.length === 0) {
    throw new Error('Facebook settings evaluated before native initialization');
  }

  return {
    default: {
      initializeSDK: mockSettingsInitializeSDK,
      setAdvertiserTrackingEnabled: jest.fn(async (..._args: unknown[]) => false),
    },
  };
});

jest.mock('react-native-fbsdk-next/lib/commonjs/FBAppEventsLogger', () => {
  if (mockSettingsInitializeSDK.mock.calls.length === 0) {
    throw new Error('App events evaluated before Settings.initializeSDK');
  }
  return { default: { logEvent: mockLogEvent } };
});

describe('metaEvents', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.resetAllMocks();
    jest.resetModules();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  test('initializes the native SDK before evaluating the package barrel', () => {
    const { metaEvents } = require('@/services/metaEvents');

    expect(() => metaEvents.logTutorialComplete()).not.toThrow();
    expect(mockInitializeSDK).toHaveBeenCalledTimes(1);
    expect(mockSettingsInitializeSDK).toHaveBeenCalledTimes(1);
    expect(mockLogEvent).toHaveBeenCalledTimes(1);
  });

  test('preserves early events in order while the native logger starts', () => {
    const { metaEvents } = require('@/services/metaEvents');
    const unavailable = () => {
      throw new Error('not ready');
    };
    mockGetConstants.mockImplementationOnce(unavailable).mockImplementationOnce(unavailable);
    metaEvents.log('first');
    metaEvents.log('second', { count: 2 });
    expect(mockLogEvent).not.toHaveBeenCalled();
    jest.runAllTimers();
    expect(mockLogEvent.mock.calls).toEqual([['first'], ['second', { count: 2 }]]);
    expect(mockSettingsInitializeSDK).toHaveBeenCalledTimes(1);
  });

  test('stops retrying an unavailable SDK and recovers on a later event', () => {
    const { metaEvents } = require('@/services/metaEvents');
    mockInitializeSDK.mockImplementation(() => {
      throw new Error('unavailable');
    });
    metaEvents.log('expired');
    jest.runAllTimers();
    expect(mockInitializeSDK).toHaveBeenCalledTimes(4);
    mockInitializeSDK.mockReset();
    metaEvents.log('later');
    expect(mockLogEvent.mock.calls).toEqual([['later']]);
  });

  test('does not resubmit a call that threw during dispatch', () => {
    const { metaEvents } = require('@/services/metaEvents');
    mockLogEvent.mockImplementationOnce(() => {
      throw new Error('unknown delivery state');
    });
    metaEvents.log('first');
    metaEvents.log('second');
    jest.runAllTimers();
    expect(mockLogEvent.mock.calls).toEqual([['first'], ['second']]);
  });
});
