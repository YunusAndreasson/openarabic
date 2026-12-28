import { StyleSheet } from 'react-native';

import { GlyphButton } from '@/components/ui';
import { MIN_TOUCH_TARGET } from '@/constants/layout';
import { STRINGS } from '@/constants/strings';
import { useReadLaterToggle } from '@/hooks/articles/useReadLaterToggle';
import { useAuth } from '@/hooks/auth/useAuth';
import { useReadingList } from '@/hooks/playlist/useReadingList';
import { useColors } from '@/hooks/theme/useColors';
import type { ArticleId } from '@/types/branded.types';
import { fillTemplate } from '@/utils/fillTemplate';

interface ArticleBookmarkButtonProps {
  articleId: ArticleId;
  title: string;
}

const styles = StyleSheet.create({
  rowControl: {
    alignItems: 'center',
    justifyContent: 'center',
    width: MIN_TOUCH_TARGET.MEDIUM,
    height: MIN_TOUCH_TARGET.MEDIUM,
  },
});

/** A saved text's bookmark on the Read later list. Browsing cards carry none. */
export function ArticleBookmarkButton({ articleId, title }: ArticleBookmarkButtonProps) {
  const { user } = useAuth();
  const { data } = useReadingList(user?.id);
  const colors = useColors();
  const { saved, toggle } = useReadLaterToggle(
    articleId,
    data.some(item => item.article_id === articleId),
  );
  const handlePress = () => void toggle();

  const label = fillTemplate(saved ? STRINGS.READ_LATER_REMOVE : STRINGS.READ_LATER_SAVE, {
    title,
  });
  const icon = saved ? 'bookmark' : 'bookmark-outline';
  // Selected takes the tint, as the reader's own bookmark does.
  const iconColor = saved ? colors.tint : colors.icon;

  return (
    <GlyphButton
      accessibilityLabel={label}
      accessibilityState={{ selected: saved }}
      color={iconColor}
      hapticType="selection"
      hitSlop={0}
      icon={icon}
      onPress={handlePress}
      style={styles.rowControl}
    />
  );
}
