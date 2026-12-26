import { EmailLayout } from "./layout";

export const DueReminderTemplate = ({
  cardTitle,
  boardName,
  dueText,
  cardUrl,
}: {
  cardTitle: string;
  boardName: string;
  dueText: string;
  cardUrl: string;
}) => (
  <EmailLayout
    preview={`${cardTitle} is ${dueText}`}
    title="Due date reminder"
    buttonLabel="View card"
    buttonHref={cardUrl}
  >
    <strong>{cardTitle}</strong> in the board <strong>{boardName}</strong> is{" "}
    {dueText}.
  </EmailLayout>
);

export default DueReminderTemplate;
