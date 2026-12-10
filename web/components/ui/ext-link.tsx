/** External link (new tab) that renders greyed out when its URL isn't configured. Works in server and client components. */
export default function ExtLink({
  href,
  className = "",
  children,
  ...rest
}: {
  href?: string;
  className?: string;
  children: React.ReactNode;
} & Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "href" | "className" | "children">) {
  if (!href) {
    return (
      <span aria-disabled className={`${className} cursor-not-allowed opacity-50`}>
        {children}
      </span>
    );
  }
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className} {...rest}>
      {children}
    </a>
  );
}
