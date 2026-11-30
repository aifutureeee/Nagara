const CATEGORIES = [
  { id: "phone", label: "Mobile phone" },
  { id: "laptop", label: "Laptop" },
  { id: "television", label: "Television" },
  { id: "refrigerator", label: "Refrigerator" },
  { id: "washing_machine", label: "Washing machine" },
  { id: "air_conditioner", label: "Air conditioner" },
];

const STATUSES = [
  { id: "requested", label: "Request saved" },
  { id: "acknowledged", label: "Acknowledged" },
  { id: "in_service", label: "With service centre" },
  { id: "ready", label: "Ready for you" },
  { id: "completed", label: "Completed" },
];

const STATUS_NOTES = {
  requested: "You described the problem and Nagara saved a repair request on this computer.",
  acknowledged: "Marked as acknowledged. A real service centre is not connected in this demo.",
  in_service: "Marked as with the service centre. This is a demo status you can change yourself.",
  ready: "Marked as ready to collect or to be delivered.",
  completed: "Marked as completed.",
};

function categoryById(id) {
  return CATEGORIES.find((category) => category.id === id) || null;
}

function statusById(id) {
  return STATUSES.find((status) => status.id === id) || null;
}

module.exports = {
  CATEGORIES,
  STATUSES,
  STATUS_NOTES,
  categoryById,
  statusById,
};
