export function HowItWorks() {
  return (
    <div className="howto">
      <div className="howto-step">
        <div className="howto-num">STEP 01</div>
        <h3>Describe the goal</h3>
        <p>
          Tell PlanForge what you want to achieve — "learn Rust", "launch a podcast",
          "pass the AWS exam". Pick a rough duration and your experience level.
        </p>
      </div>
      <div className="howto-step">
        <div className="howto-num">STEP 02</div>
        <h3>AI forges a phased plan</h3>
        <p>
          The planner breaks your goal into sequential phases. Each phase ends with a{' '}
          <b>gate</b>: concrete criteria that prove the phase is done.
        </p>
      </div>
      <div className="howto-step">
        <div className="howto-num">STEP 03</div>
        <h3>Work the board, pass the gates</h3>
        <p>
          Only one phase is active at a time — later phases stay locked until you pass the
          gate before them. The board always tells you the single next thing to do.
        </p>
      </div>
    </div>
  );
}
