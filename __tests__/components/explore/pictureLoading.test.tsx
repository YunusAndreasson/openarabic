/**
 * Explore loads a cover when it is about to be seen. It used to fetch every one
 * on the page at launch.
 */

import { fireEvent, render } from '@testing-library/react-native';
import { useContext } from 'react';
import { Dimensions, Text } from 'react-native';

import { SnapRail } from '@/components/common/SnapRail';
import { ArticleList } from '@/components/explore/ArticleList';
import { useShelfReach } from '@/components/explore/feedReach';
import { EnhancedImage } from '@/components/ui/EnhancedImage';
import { PictureGate } from '@/components/ui/PictureGate';

jest.mock('expo-image', () => {
  const { Text: Source } = jest.requireActual<typeof import('react-native')>('react-native');
  return { Image: ({ source }: { source: string | null }) => <Source>{source ?? 'none'}</Source> };
});

const Cover = ({ name }: { name: string }) => (
  <Text>{`${name} ${useContext(PictureGate) ? 'loads' : 'waits'}`}</Text>
);

const covers = Array.from({ length: 10 }, (_, index) => <Cover key={index} name={`${index}`} />);

test('a rail loads the covers in sight and the next one', async () => {
  // Two of these, and part of a third, fit across the window.
  const itemWidth = Dimensions.get('window').width / 2.5;
  const { getAllByText } = await render(<SnapRail itemWidth={itemWidth}>{covers}</SnapRail>);
  expect(getAllByText(/loads/)).toHaveLength(4);
  expect(getAllByText(/waits/)).toHaveLength(6);
});

test('a rail that is wholly on the screen loads the rest before it is swiped', async () => {
  const { queryAllByText } = await render(
    <SnapRail itemWidth={500} isInSight>
      {covers}
    </SnapRail>,
  );
  expect(queryAllByText(/waits/)).toHaveLength(0);
});

test('a rail far down the page loads none', async () => {
  const { queryAllByText } = await render(
    <SnapRail itemWidth={500} picturesHeld>
      {covers}
    </SnapRail>,
  );
  expect(queryAllByText(/loads/)).toHaveLength(0);
});

test('a shelf loads a screen ahead, or once the page moves, and in full once seen', async () => {
  const { height } = Dimensions.get('window');
  const Shelf = ({ name, top }: { name: string; top: number }) => {
    const { isNear, isInSight } = useShelfReach({ top, bottom: top + 200 });
    return <Text>{`${name} ${isInSight ? 'in full' : isNear ? 'starts' : 'waits'}`}</Text>;
  };
  const onScroll = jest.fn();
  const { getByText, getByTestId } = await render(
    <ArticleList
      onScroll={onScroll}
      ListHeaderComponent={
        <>
          <Shelf name="first" top={height * 1.5} />
          <Shelf name="last" top={height * 3} />
        </>
      }
    />,
  );
  const feed = getByTestId('explore-feed');
  const scrollTo = (y: number) =>
    fireEvent.scroll(feed, {
      nativeEvent: { contentOffset: { x: 0, y }, layoutMeasurement: { width: 400, height } },
    });

  await fireEvent(feed, 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: 400, height } },
  });
  expect(getByText('first starts')).toBeTruthy();
  expect(getByText('last waits')).toBeTruthy();

  // At the top a new section is meant to be seen. Further down it must not move
  // what is being looked at.
  expect(feed.props.maintainVisibleContentPosition).toBeUndefined();
  await scrollTo(100);
  expect(getByTestId('explore-feed').props.maintainVisibleContentPosition).toEqual({
    minIndexForVisible: 0,
  });
  expect(getByText('last starts')).toBeTruthy();
  await scrollTo(height);
  expect(getByText('first in full')).toBeTruthy();
  await scrollTo(0);
  expect(getByText('first in full')).toBeTruthy();
  // The tab bar still hears every scroll.
  expect(onScroll).toHaveBeenCalledTimes(3);
});

test('outside a feed there is nothing to wait for', async () => {
  const Probe = () => <Text>{JSON.stringify(useShelfReach({ top: 9999, bottom: 9999 }))}</Text>;
  const { getByText } = await render(<Probe />);
  expect(getByText('{"isNear":true,"isInSight":true}')).toBeTruthy();
});

test('a picture behind a closed gate is not asked for', async () => {
  const picture = (open: boolean) => (
    <PictureGate value={open}>
      <EnhancedImage source="https://example.com/cover.webp" />
    </PictureGate>
  );
  const { getByText, rerender } = await render(picture(false));
  expect(getByText('none')).toBeTruthy();
  await rerender(picture(true));
  expect(getByText('https://example.com/cover.webp')).toBeTruthy();
});
