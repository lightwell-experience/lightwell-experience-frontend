import { ModalBody, ModalHeader, ModalVariant } from '@patternfly/react-core';

import { LwModal } from 'kit/components/primitives';

import { ContentItem } from 'services/Content/ContentApi';

import { formatRepositoryName } from '../../helpers';
import ConnectRepositoryContent from './ConnectRepositoryContent';

type ConnectRepositoryModalProps = {
  repository: Pick<
    ContentItem,
    'name' | 'published_distribution_url' | 'content_type' | 'uuid' | 'security_level'
  >;
  isOpen: boolean;
  onClose: () => void;
};

/** Connect snippets for one repository. Controlled: the caller owns the trigger and open state. */
const ConnectRepositoryModal = ({ repository, isOpen, onClose }: ConnectRepositoryModalProps) => (
  <LwModal
    variant={ModalVariant.large}
    position='top'
    isOpen={isOpen}
    onClose={onClose}
    aria-labelledby='lightwell-connect-repository-modal-title'
    ouiaId='lightwell-connect-repository-modal'
  >
    <ModalHeader
      title={`Connect to ${formatRepositoryName(repository.content_type, repository.security_level, repository.name)}`}
      labelId='lightwell-connect-repository-modal-title'
    />
    <ModalBody>
      <ConnectRepositoryContent repository={repository} />
    </ModalBody>
  </LwModal>
);

export default ConnectRepositoryModal;
