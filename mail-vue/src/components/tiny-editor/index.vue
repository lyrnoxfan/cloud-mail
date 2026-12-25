<template>
  <div class="editor-box">
    <loading class="loading" v-if="!isInitialized"/>
    <!-- TinyMCE copies an inline display:none to the editor container. -->
    <textarea style="position: absolute; opacity: 0" tabindex="-1" :id="editorId" ref="editorRef"></textarea>
  </div>
</template>

<script setup>
import {ref, onMounted, onBeforeUnmount, watch, nextTick, shallowRef, computed} from 'vue';
import loading from "@/components/loading/index.vue";
import {useI18n} from 'vue-i18n'
import {useUiStore} from '@/store/ui.js'
import {useSettingStore} from '@/store/setting.js'
import {isSaveShortcut} from '@/utils/compose.js'

defineExpose({
  resetContent,
  focus,
  getContent,
  getText
})

const props = defineProps({
  editorId: {
    type: String,
    default: () => `editor-${Date.now()}`
  }
});


const {locale} = useI18n()
const emit = defineEmits(['focus', 'save']);
const editor = shallowRef(null);
let pendingContent = '';
const isInitialized = ref(false);
const editorRef = ref(null);
const uiStore = useUiStore();
const settingStore = useSettingStore();

onMounted(() => {
  initTinyMCE();
});

onBeforeUnmount(() => {
  destroyEditor();
});

watch(() => [uiStore.dark, settingStore.lang], () => {
  if (!window.tinymce) return;
  pendingContent = getContent();
  destroyEditor();
  initEditor();
});

const language = computed(() => {
  if (locale.value === 'zh') {
    return 'zh_CN'
  }

  return 'en'
})

function resetContent(content = '') {
  pendingContent = content;
  // Reset undo history as well, so undo never restores a different message.
  if (isInitialized.value) editor.value.resetContent(content);
}

function initTinyMCE() {
  if (window.tinymce) {
    initEditor();
  } else {
    const script = document.createElement('script');
    script.src = '/tinymce/tinymce.min.js';
    script.onload = () => {
      if (editorRef.value && !editor.value) initEditor();
    };
    document.head.appendChild(script);
  }
}

function initEditor() {
  window.tinymce.init({
    selector: `#${props.editorId}`,
    statusbar: false,
    height: "100%",
    //relative_urls: false,  //阻止 img标签域名和网站域名相同 自动把链接转换相对路径
    //remove_script_host: false, // 阻止删除 URL 中的域名
    forced_root_block: 'div',
    skin: `${uiStore.dark ? 'oxide-dark' : 'oxide'}`,
    content_css: `/tinymce/css/index.css,${uiStore.dark ? 'dark' : 'default'}`,
    content_style: `:root {
         --scrollbar-track-color: ${uiStore.dark ? '#141414' : '#FFFFFF'};
         --scrollbar-thumb-color: ${uiStore.dark ? '#8D9095' : '#A8ABB2'};
    }`,
    plugins: 'link image advlist lists  emoticons fullscreen  table preview code',
    toolbar: 'bold emoticons forecolor backcolor italic fontsize | alignleft aligncenter alignright alignjustify | outdent indent |  bullist numlist | link image  | table code preview fullscreen',
    toolbar_mode: 'scrolling',
    font_size_formats: '8px 10px 12px 14px 16px 18px 24px 36px',
    emoticons_search: false,
    language: language.value,
    language_load: true,
    menubar: false,
    license_key: 'gpl',
    noneditable_class: 'mceNonEditable',
    setup: (ed) => {
      editor.value = ed;
      ed.on('init', () => {
        if (ed !== editor.value) return;
        ed.resetContent(pendingContent);
        isInitialized.value = true;
      });
      // Iframe keyboard events don't bubble up to the compose window.
      ed.on('keydown', (event) => {
        if (!isSaveShortcut(event)) return;
        event.preventDefault();
        if (!event.repeat) emit('save');
      });
      ed.on('focus', () => {
        emit('focus');
      })
    },
    branding: false,
    file_picker_types: 'image',
    image_dimensions: false,
    image_description: false,
    link_title: false,
    dialog_type: 'none',
    file_picker_callback: (callback, value, meta) => {
      const input = document.createElement('input');
      input.setAttribute('type', 'file');
      input.setAttribute('accept', 'image/*');

      input.addEventListener('change', async (e) => {
        let file = e.target.files[0];
        const reader = new FileReader();
        reader.onload = () => {
          const id = 'blobid' + (new Date()).getTime();
          const blobCache = tinymce.activeEditor.editorUpload.blobCache;
          const base64 = reader.result.split(',')[1];
          const blobInfo = blobCache.create(id, file, base64);
          blobCache.add(blobInfo);

          callback(blobInfo.blobUri(), {title: file.name});
        }
        reader.readAsDataURL(file);
      });

      input.click();
    }
  });
}

function focus() {
  nextTick(() => {
    if (isInitialized.value) editor.value.focus()
  })
}

function getContent() {
  return isInitialized.value ? editor.value.getContent() : pendingContent
}

function getText() {
  if (isInitialized.value) return editor.value.getContent({format: 'text'})
}

function destroyEditor() {
  if (editor.value) {
    isInitialized.value = false;
    editor.value.remove();
    editor.value = null;
  }
}
</script>

<style lang="scss" scoped>
.editor-box {
  position: relative;
  min-height: 0;
  min-width: 0;
  height: 100%;
  width: 100%;
}

.loading {
  position: absolute;
  inset: 0;
  margin: auto;
  pointer-events: none;
}

:deep(.tox-tbtn.tox-tbtn--select.tox-tbtn--bespoke) {
  width: 80px !important;
}

:deep(.tox.tox-tinymce.tox-fullscreen) {
  padding-right: 15px;
  padding-left: 15px;
  padding-bottom: 15px;
  background: var(--el-bg-color);
  @media (max-width: 767px) {
    padding-right: 10px;
    padding-left: 10px;
    padding-bottom: 10px;
  }
}

:deep(.tox-tinymce) {
  border: none;
  border-radius: 0;
}

:deep(.tox-toolbar__group) {
  padding-left: 0 !important;
  margin: 0 !important;
}

:deep(.tox-tbtn) {
  margin: 0 !important;
}

:deep(.tox .tox-edit-area::before) {
  display: none;
}

</style>
