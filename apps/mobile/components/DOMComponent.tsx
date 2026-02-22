'use dom';

export default function DOMComponent({
  name,
  dom,
}: {
  name: string;
  dom?: import('expo/dom').DOMProps;
}) {
  return (
    <div style={{ padding: 20 }}>
      <h1 style={{ color: '#333', fontSize: 24 }}>Hello, {name}!</h1>
      <p style={{ color: '#666' }}>
        This is a DOM component rendered inside a native app using the 'use dom' directive.
      </p>
    </div>
  );
}
