import { createApp } from 'vue';
import 'element-plus/es/components/button/style/css';
import '../../assets/tokens.css';
import './element.css';
import './shell.css';
import Shell from './Shell.vue';

// The portal markup and its scripts stay as they are; the shell takes over the page frame
// (top bar, navigation) and moves the existing <main> into its content area.
const host = document.getElementById('app-shell');
if (host) createApp(Shell).mount(host);
