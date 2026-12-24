export function Mark() {
  return <svg aria-hidden="true" viewBox="0 0 40 44" width="36" height="40">
    <path fill="#48685b" d="M20 44C14 39 1 28 1 19a19 19 0 1 1 38 0c0 9-13 20-19 25"/>
    <path fill="white" d="M20 29C-1 15 16 8 20 16c4-8 21-1 0 13"/>
  </svg>;
}

function House({ x, y, wall, roof, scale }: { x:number, y:number, wall:string, roof:string, scale:number }) {
  return <g transform={`translate(${x} ${y}) scale(${scale})`}>
    <path fill={wall} d="M0 0v-118l60-55 60 55V0Z"/>
    <path fill={roof} d="M120 0v-118h62V0Z"/>
    <path fill="#143e48" opacity=".25" d="M120 0v-118h62V0Z"/>
    <path fill={wall} d="M136-130v-44h19v44"/>
    <path fill={roof} d="M-10-115l70-67h65l66 67h-72l-59-53-60 53Z"/>
    <path stroke="#193f47" strokeWidth="7" fill="none" d="M-9-113l69-64 68 64h62"/>
    {[[48,-125],[16,-80],[80,-80],[138,-79],[138,-37]].map(([a,b]) =>
      <g key={a+'-'+b} transform={`translate(${a} ${b})`}>
        <rect width="24" height="30" rx="2" fill="#235161" stroke="#fff7de" strokeWidth="4"/>
        <path stroke="#fff7de" strokeWidth="2" d="M12 0v30M0 14h24"/>
      </g>)}
    <path fill={roof} d="M43 0v-32a17 17 0 0 1 34 0V0Z"/>
    <circle cx="69" cy="-18" r="2.5" fill="white"/>
  </g>;
}

function Tree({x,y,size,color}:{x:number,y:number,size:number,color:string}) {
  return <g transform={`translate(${x} ${y}) scale(${size})`}>
    <path fill={color} d="M0-154C-34-154-68-34 0-34S34-154 0-154"/>
    <path stroke="#17474b" strokeWidth="5" strokeLinecap="round" fill="none" d="M0 0v-111M0-61l19-24M0-76l-16-18"/>
  </g>;
}

export function Neighborhood() {
  return <svg className="scene" aria-hidden="true" viewBox="0 0 580 450">
    <defs>
      <linearGradient id="dawn" x2="0" y2="1"><stop stopColor="#a1e2dd"/><stop offset="1" stopColor="#fff4cb"/></linearGradient>
    </defs>
    <path fill="url(#dawn)" d="M35 345C-14 214 103 42 261 37S557 124 545 345Z"/>
    <circle cx="407" cy="136" r="65" fill="#ffbf51"/>
    <path fill="#fffdf4" d="M78 151q5-23 28-21a30 30 0 0 1 58 2q25-5 32 19ZM375 161q6-17 27-16a26 26 0 0 1 50 0q24-6 33 16Z"/>
    <path stroke="#19515b" strokeWidth="3" strokeLinecap="round" fill="none" d="M174 83q11-3 16 7 5-11 16-10m-3-18q8-2 12 5 4-8 12-7m111 63q9-3 14 6 3-9 13-10"/>
    <path fill="#85c5a1" d="M31 328Q65 157 280 250Q490 116 547 330Z"/>
    <Tree x={94} y={329} size={1.1} color="#358e76"/>
    <Tree x={472} y={330} size={1.24} color="#1f766a"/>
    <House x={329} y={342} scale={0.85} wall="#ffae79" roof="#b84634"/>
    <House x={80} y={343} scale={0.76} wall="#fff1c9" roof="#30887f"/>
    <House x={199} y={354} scale={1.08} wall="#ffda90" roof="#ed724e"/>
    <Tree x={179} y={355} size={0.8} color="#68b66f"/>
    <Tree x={508} y={354} size={0.94} color="#86ba59"/>
    <Tree x={56} y={355} size={0.71} color="#95bf4f"/>
    <path fill="#72b973" d="M13 356q4-32 31-24 20-30 48 6l334 6q18-38 47-15 22-16 34 8 38-26 56 19-246 105-550 0"/>
    <path fill="#ffe1af" d="M245 354h38q87 12 36 32t9 21l-95 1q-43-16 30-28t-18-26"/>
    <path stroke="#fff6de" strokeWidth="6" d="M67 344h88m-80-10v24m18-24v24m18-24v24m18-24v24m18-24v24"/>
    <g stroke="#183f4a" strokeWidth="4" fill="none" strokeLinejoin="round" strokeLinecap="round">
      <circle cx="393" cy="368" r="21"/><circle cx="461" cy="368" r="21"/>
      <path stroke="#ffedb0" d="M393 368l18-30 15 30h-33l54-30-21 30"/>
      <path d="M461 368l-19-46h12m-43 16-5-10m-7 0h14"/>
    </g>
    <g transform="translate(238 17) scale(2.25)"><Mark/></g>
    <ellipse cx="283" cy="129" rx="15" ry="4" fill="#1f665e" opacity=".22"/>
  </svg>;
}
