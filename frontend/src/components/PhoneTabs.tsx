import { useState } from "react";
import type { PreviewResponse } from "../types";

interface PhoneTabsProps {
  preview: PreviewResponse;
  phoneNumbers: string[];
}

type TabId =
  | "valid"
  | "invalid"
  | "duplicates"
  | "empty"
  | "missingCode"
  | "warnings";

export function PhoneTabs({ preview, phoneNumbers }: PhoneTabsProps) {
  const [activeTab, setActiveTab] = useState<TabId>("valid");

  const stats = preview.stats;
  const invalidEntries = preview.invalidEntries || [];
  const emptyEntries = preview.emptyEntries || [];
  const duplicateEntries = preview.duplicateEntries || [];
  const missingCodeEntries = preview.missingCodeEntries || [];
  const warningEntries = preview.warningEntries || [];

  const tabs: Array<{ id: TabId; label: string; count: number; icon: string }> =
    [
      { id: "valid", label: "Valid", count: phoneNumbers.length, icon: "✅" },
      {
        id: "invalid",
        label: "Invalid",
        count: stats?.invalid || 0,
        icon: "❌",
      },
      {
        id: "duplicates",
        label: "Duplicates",
        count: stats?.duplicates || 0,
        icon: "🔁",
      },
      {
        id: "empty",
        label: "Empty",
        count: stats?.empty || 0,
        icon: "🔲",
      },
    ];

  if ((stats?.missingCode || 0) > 0) {
    tabs.push({
      id: "missingCode",
      label: "Missing Code",
      count: stats?.missingCode || 0,
      icon: "🔢",
    });
  }

  if ((stats?.warnings || 0) > 0) {
    tabs.push({
      id: "warnings",
      label: "+521 Format",
      count: stats?.warnings || 0,
      icon: "⚠️",
    });
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
      {/* Tab Headers */}
      <div className="flex border-b border-gray-200 overflow-x-auto">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`
              flex items-center gap-2 px-4 py-3 text-sm font-medium whitespace-nowrap
              transition-colors border-b-2 -mb-px
              ${
                activeTab === tab.id
                  ? "border-blue-500 text-blue-600 bg-blue-50"
                  : "border-transparent text-gray-600 hover:text-gray-900 hover:bg-gray-50"
              }
            `}
          >
            <span>{tab.icon}</span>
            <span>{tab.label}</span>
            <span
              className={`
              px-2 py-0.5 rounded-full text-xs
              ${activeTab === tab.id ? "bg-blue-100" : "bg-gray-100"}
            `}
            >
              {tab.count.toLocaleString()}
            </span>
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="p-4 max-h-96 overflow-y-auto">
        {activeTab === "valid" && (
          <div className="space-y-1">
            {phoneNumbers.length === 0 ? (
              <p className="text-gray-500 text-center py-8">
                No valid phone numbers
              </p>
            ) : (
              phoneNumbers.map((phone, i) => (
                <div
                  key={i}
                  className="px-3 py-2 bg-green-50 rounded text-green-800 font-mono text-sm"
                >
                  {phone}
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === "invalid" && (
          <div className="space-y-1">
            {invalidEntries.length === 0 ? (
              <p className="text-gray-500 text-center py-8">
                No invalid entries
              </p>
            ) : (
              invalidEntries.map((entry, i) => (
                <div
                  key={i}
                  className="px-3 py-2 bg-red-50 rounded text-red-800 text-sm flex justify-between"
                >
                  <span className="font-mono">{entry.value}</span>
                  <span className="text-red-600 text-xs">
                    {entry.sheetName}!{entry.cell} - {entry.reason}
                  </span>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === "duplicates" && (
          <div className="space-y-1">
            {duplicateEntries.length === 0 ? (
              <p className="text-gray-500 text-center py-8">
                No duplicates found
              </p>
            ) : (
              duplicateEntries.map((entry, i) => (
                <div
                  key={i}
                  className="px-3 py-2 bg-yellow-50 rounded text-yellow-800 text-sm flex justify-between"
                >
                  <span className="font-mono">{entry.value}</span>
                  <span className="text-yellow-600 text-xs">
                    {entry.sheetName}!{entry.cell}
                  </span>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === "empty" && (
          <div className="space-y-1">
            {emptyEntries.length === 0 ? (
              <p className="text-gray-500 text-center py-8">No empty cells</p>
            ) : (
              emptyEntries.map((entry, i) => (
                <div
                  key={i}
                  className="px-3 py-2 bg-gray-50 rounded text-gray-600 text-sm"
                >
                  {entry.sheetName}!{entry.cell}
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === "missingCode" && (
          <div className="space-y-1">
            {missingCodeEntries.length === 0 ? (
              <p className="text-gray-500 text-center py-8">
                No entries missing country code
              </p>
            ) : (
              missingCodeEntries.map((entry, i) => (
                <div
                  key={i}
                  className="px-3 py-2 bg-orange-50 rounded text-orange-800 text-sm flex justify-between"
                >
                  <span className="font-mono">{entry.value}</span>
                  <span className="text-orange-600 text-xs">
                    {entry.sheetName}!{entry.cell}
                  </span>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === "warnings" && (
          <div className="space-y-1">
            {warningEntries.length === 0 ? (
              <p className="text-gray-500 text-center py-8">No warnings</p>
            ) : (
              <>
                <div className="mb-3 p-3 bg-amber-100 rounded-lg text-amber-800 text-sm">
                  ⚠️ These phone numbers use the +521 format (old Mexico mobile
                  prefix). They are valid but should be updated to +52 format.
                </div>
                {warningEntries.map((entry, i) => (
                  <div
                    key={i}
                    className="px-3 py-2 bg-amber-50 rounded text-amber-800 text-sm flex justify-between"
                  >
                    <span className="font-mono">{entry.value}</span>
                    <span className="text-amber-600 text-xs">
                      {entry.sheetName}!{entry.cell}
                    </span>
                  </div>
                ))}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
