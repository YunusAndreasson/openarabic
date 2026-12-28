import { CloseButton } from '@/components/ui';
import { ROUTE_PATHS } from '@/constants/routes';
import { dismissOrReplace } from '@/utils/sheetNavigation';

const closeModal = () => dismissOrReplace(ROUTE_PATHS.EXPLORE_TAB);

export const renderCloseButton = () => <CloseButton onPress={closeModal} />;
