import { type ReactNode } from 'react';
import { FormattedMessage } from 'react-intl';

export const boldName = (chunks: ReactNode) => <span className="font-semibold text-chrome-text">{chunks}</span>;

type RequestRoomNoticeProps = {
  textId: string;
  name: string;
};

export const RequestRoomNotice = ({ textId, name }: RequestRoomNoticeProps) => {
  return (
    <div className="shrink-0 border-t border-chrome-line px-4 py-3">
      <p className="text-sm text-chrome-muted">
        <FormattedMessage id={textId} values={{ name, b: boldName }} />
      </p>
    </div>
  );
};
