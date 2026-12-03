// The desktop pet's scripts are classic scripts; this module hands them the shared brain.
import { reply } from "./brain.js"
import { formatWhen, parseReminder, reminderCommand } from "./reminders.js"

window.dogBrain = { reply }
window.dogReminders = { parseReminder, reminderCommand, formatWhen }
