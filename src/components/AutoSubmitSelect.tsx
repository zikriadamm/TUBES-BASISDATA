"use client";

export function AutoSubmitSelect({
  name,
  id,
  defaultValue,
  className,
  style,
  children,
}: {
  name: string;
  id?: string;
  defaultValue: string | number;
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}) {
  return (
    <select
      name={name}
      id={id}
      defaultValue={String(defaultValue)}
      className={className}
      style={style}
      onChange={(e) => e.currentTarget.form?.requestSubmit()}
    >
      {children}
    </select>
  );
}
