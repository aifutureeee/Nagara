function buildAdvice(problem, product, warrantyStatus) {
  const text = problem.toLowerCase();
  const steps = [];
  const name = `${product.brand} ${product.model}`;

  if (/smell|burn|smoke|spark/.test(text)) {
    steps.push("If you smell burning or see smoke, switch the product off at the wall and unplug it if you can do that safely. Do not keep using it.");
  }

  if (/leak|water|drip|flood|puddle/.test(text)) {
    steps.push("Turn off the water supply to this product if it has a tap, then unplug it.");
    steps.push("If the floor is wet, stay away from sockets. Only switch off the room's power if the switch itself is dry.");
    if (product.category === "washing_machine") {
      steps.push("Look at the inlet hose, the drain hose, and the detergent drawer. A loose joint or a blocked drain is a common cause. Do not start another wash.");
    } else if (product.category === "refrigerator") {
      steps.push("Check the drain tray at the back, and check that the door was fully shut.");
    } else if (product.category === "air_conditioner") {
      steps.push("A drip from the indoor unit often means a blocked drain pipe. Put a bucket under it and leave the AC off until someone checks it.");
    }
  }

  if (/not cooling|no cool|isn't cooling|is not cooling|warm air|blows warm|not cold/.test(text)) {
    if (product.category === "air_conditioner") {
      steps.push("Set the mode to Cool and the temperature lower than the room. Give it about 15 minutes.");
      steps.push("If the filter looks dusty, wash it and let it dry before putting it back. Make sure clothes or boxes are not blocking the outdoor unit.");
      steps.push("If it still blows warm air, it may need gas or a part. That is a job for a technician, not a home fix.");
    } else if (product.category === "refrigerator") {
      steps.push("Check the temperature setting, and wipe the door seal so it closes flat.");
      steps.push("Leave a little space behind the fridge for air to move. Let hot food cool before it goes in.");
      steps.push("If the fridge stays warm for several hours, book a technician.");
    }
  }

  if (/battery|won't charge|will not charge|not charging|drains/.test(text) && (product.category === "phone" || product.category === "laptop")) {
    steps.push("Try a different cable and a charger you know works.");
    steps.push("If the battery is swollen, stop charging it and do not press the screen. Take it to an authorised centre.");
  }

  if (/screen|display|no picture|blank|lines on/.test(text)) {
    steps.push("Switch it off, unplug it for two minutes, then switch it on again.");
    if (product.category === "television") {
      steps.push("Check the HDMI cable and try another source, such as the TV tuner. A dark line across the picture usually needs a workshop, not a setting change.");
    }
  }

  if (/noise|loud|grinding|vibrat|shak|rattle/.test(text)) {
    steps.push("Stop the cycle, or switch the product off, if the noise is new and loud.");
    steps.push("Check that it sits flat and that nothing is rattling against the cabinet.");
  }

  if (steps.length === 0) {
    steps.push("If you see sparks, smoke, or water near electricity, switch it off and leave it off.");
    steps.push("Write down any error code on the display, and what you were doing when the problem started.");
    steps.push("A photo of the model sticker helps a service centre bring the right part.");
  }

  if (warrantyStatus === "expired") {
    steps.push(`The warranty on your ${name} has ended, so this is usually a paid repair. Ask for the price before work starts.`);
  } else if (warrantyStatus === "expiring") {
    steps.push(`The warranty on your ${name} is close to ending. An authorised centre is the safer choice if you want the visit to count as warranty work.`);
  } else {
    steps.push(`Your ${name} still has warranty left. Use an authorised centre if you want the repair covered.`);
  }

  return steps;
}

module.exports = { buildAdvice };
