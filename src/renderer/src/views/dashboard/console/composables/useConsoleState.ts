import { ref } from 'vue'

const selectedProjectDir = ref('')
const selectedProjectId = ref('')
const searchKeyword = ref('')

export function useConsoleState() {
  return { selectedProjectDir, selectedProjectId, searchKeyword }
}
