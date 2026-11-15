export function wheelGeometry(width, height) {
  const radius = Math.max(100, Math.min(width * 0.49, height * 0.98, 650))
  const trackRadius = radius * 0.82
  const tickRadius = radius * 0.94
  const pinLength = radius * 0.055
  const pinWidth = radius * 0.012
  const fontSize = Math.max(27, Math.min(36, width * 0.028))
  const centerOffset = 14
  const visibleAngle = Math.acos((centerOffset + fontSize) / trackRadius)
  const halfCount = Math.max(3, Math.min(12,
    Math.floor((visibleAngle * trackRadius) / (fontSize + 13))))
  const step = visibleAngle / halfCount

  return { radius, trackRadius, tickRadius, pinLength, pinWidth, fontSize, centerOffset, step, halfCount }
}

export function wheelSlots(position, geometry, minIndex, maxIndex) {
  // Mount and retire glyphs only after they have passed below the clipped stage.
  const buffer = Math.ceil((Math.PI / 2 + 0.5) / geometry.step)
  const center = Math.floor(position)
  const slots = []
  for (let index = center - buffer; index <= center + buffer; index += 1) {
    if (index < minIndex || index > maxIndex) continue
    const angle = (index - position) * geometry.step
    slots.push({
      index,
      angle,
      x: geometry.trackRadius * Math.sin(angle),
      y: geometry.centerOffset - geometry.trackRadius * Math.cos(angle),
      tickX: geometry.tickRadius * Math.sin(angle),
      tickY: geometry.centerOffset - geometry.tickRadius * Math.cos(angle),
    })
  }
  return slots
}
