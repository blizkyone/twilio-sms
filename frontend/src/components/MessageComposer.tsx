interface MessageComposerProps {
  message: string;
  title: string;
  onChange: (message: string) => void;
  onTitleChange: (title: string) => void;
  disabled: boolean;
}

export function MessageComposer({
  message,
  title,
  onChange,
  onTitleChange,
  disabled,
}: MessageComposerProps) {
  // Calculate full message length including title
  const fullMessage = title ? `${title}\n\n${message}` : message;
  const charCount = fullMessage.length;
  const smsCount = Math.ceil(charCount / 160) || 1;
  const remainingInSegment = 160 - (charCount % 160 || 160);

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4 mb-6">
      {/* Title/Header field */}
      <div className="mb-4">
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Title / Header <span className="text-gray-400">(optional)</span>
        </label>
        <input
          type="text"
          value={title}
          onChange={(e) => onTitleChange(e.target.value)}
          disabled={disabled}
          placeholder="e.g., 🎉 Special Offer from Company"
          className={`
            w-full px-4 py-2 border border-gray-300 rounded-lg
            focus:ring-2 focus:ring-blue-500 focus:border-blue-500
            disabled:bg-gray-50 disabled:text-gray-500
          `}
        />
      </div>

      {/* Message body */}
      <label className="block text-sm font-medium text-gray-700 mb-2">
        Message Body
      </label>

      <textarea
        value={message}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        placeholder="Enter your message here..."
        rows={4}
        className={`
          w-full px-4 py-3 border border-gray-300 rounded-lg
          focus:ring-2 focus:ring-blue-500 focus:border-blue-500
          disabled:bg-gray-50 disabled:text-gray-500
          resize-none
        `}
      />

      <div className="flex justify-between items-center mt-2 text-sm text-gray-500">
        <div>
          <span className={charCount > 1600 ? "text-red-500" : ""}>
            {charCount} characters
          </span>
          <span className="mx-2">•</span>
          <span>
            {smsCount} SMS segment{smsCount !== 1 ? "s" : ""}
          </span>
        </div>
        <div>{remainingInSegment} chars until next segment</div>
      </div>

      {/* Preview */}
      {(title || message) && (
        <div className="mt-4 p-3 bg-gray-50 rounded-lg border border-gray-200">
          <p className="text-xs font-medium text-gray-500 mb-2">📱 Preview:</p>
          <p className="text-sm text-gray-700 whitespace-pre-wrap">
            {fullMessage || (
              <span className="text-gray-400 italic">Empty message</span>
            )}
          </p>
        </div>
      )}
    </div>
  );
}
