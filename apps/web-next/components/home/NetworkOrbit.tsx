// Decorative linework only. No geography or live routing is encoded here.
export function NetworkOrbit() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 520 340"
      className="pointer-events-none absolute right-[-7rem] top-[-4rem] h-60 opacity-40 sm:right-[-4rem] sm:top-1/2 sm:h-[110%] sm:max-w-[53%] sm:-translate-y-1/2 sm:opacity-90 lg:right-4"
    >
      <defs>
        <radialGradient id="orb" cx=".32" cy=".18" r=".84">
          <stop stopColor="#1a837d" stopOpacity=".48" />
          <stop offset=".77" stopColor="#083033" stopOpacity=".5" />
          <stop offset="1" stopColor="#061c23" stopOpacity=".85" />
        </radialGradient>
        <linearGradient id="line" x2="1" y2=".65">
          <stop stopColor="#38f5d4" stopOpacity=".18" />
          <stop offset=".46" stopColor="#27d9c5" stopOpacity=".9" />
          <stop offset="1" stopColor="#0ea6a8" stopOpacity=".08" />
        </linearGradient>
      </defs>
      <g transform="translate(272 169) rotate(-24)" fill="none">
        <g stroke="#45ecd6" opacity=".18" strokeDasharray="2 6">
          <circle r="158" />
          <circle r="188" />
          <ellipse rx="268" ry="79" />
        </g>
        <circle r="130" fill="url(#orb)" stroke="#28bbaa" strokeOpacity=".55" />
        <g stroke="url(#line)" strokeWidth=".85">
          {[0, 19, 38, 55, 70, 81].map(deg => (
            <ellipse key={deg} rx={130 * Math.sin((deg * Math.PI) / 180)} ry="130" />
          ))}
          <path d="M0 -130V130" />
          {[-120, -104, -82, -56, -28, 0, 28, 56, 82, 104, 120].map(y => {
            const x = Math.sqrt(130 * 130 - y * y);
            return <path key={y} d={`M ${-x} ${y} Q 0 ${y + x * 0.38} ${x} ${y}`} />;
          })}
        </g>
        <path d="M -129 -15 C -290 -10 -252 96 -20 74 S 297 -46 123 -39" stroke="url(#line)" strokeWidth="1.65" />
        <path
          d="M -112 65 Q -26 -125 123 41 M -78 -104 Q 77 -95 86 95"
          stroke="#6affdc"
          strokeDasharray="3 4"
          opacity=".76"
        />
        {[
          [86, 95],
          [-112, 65],
          [123, 41],
          [-78, -104],
          [-179, 65],
          [162, -37],
        ].map(([x, y]) => (
          <g key={x} transform={`translate(${x} ${y})`}>
            <circle r="10" fill="#11e3c0" opacity=".13" />
            <circle r="4" fill="#95ffe6" stroke="#34c2ad" />
          </g>
        ))}
      </g>
    </svg>
  );
}
