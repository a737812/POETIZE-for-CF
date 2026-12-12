<template>
  <!--
    /friend 页：只展示已添加的友链列表。
    添加友链的表单已移到 /favorite 的「友人帐」里。
  -->
  <friend mode="list"></friend>
</template>

<script>
  const friend = () => import("./friend");

  export default {
    components: { friend }
  }
</script>
