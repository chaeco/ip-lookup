import typescript from '@rollup/plugin-typescript'
import { nodeResolve } from '@rollup/plugin-node-resolve'
import commonjs from '@rollup/plugin-commonjs'
import dts from 'rollup-plugin-dts'

// axios 与 mmdb-lib 是运行时依赖，由使用方 node_modules 解析。
const external = ['axios', 'mmdb-lib', /^node:/]

const config = [
  // ESM bundle — 主入口、iplocate 补充与更新入口、CLI
  {
    input: {
      index: 'src/index.ts',
      iplocate: 'src/iplocate.ts',
      'iplocate-update': 'src/iplocate-update.ts',
      'iplocate-update-cli': 'src/iplocate-update-cli.ts',
    },
    output: {
      dir: 'dist',
      format: 'es',
      entryFileNames: '[name].js',
      sourcemap: true,
    },
    plugins: [
      nodeResolve({ extensions: ['.ts', '.js'] }),
      commonjs(),
      typescript({ tsconfig: './tsconfig.json', sourceMap: true, inlineSources: true }),
    ],
    external,
  },
  // Type declarations — 按公开入口输出 .d.ts
  {
    input: {
      index: 'src/index.ts',
      iplocate: 'src/iplocate.ts',
      'iplocate-update': 'src/iplocate-update.ts',
    },
    output: {
      dir: 'dist',
      format: 'es',
      entryFileNames: '[name].d.ts',
    },
    plugins: [dts({ tsconfig: './tsconfig.build.json', respectExternal: true })],
    external,
  },
]

export default config
