// Remove the password hash from a user before sending it to the client
const cleanUser = (user) => {
  // eslint-disable-next-line no-unused-vars
  const { password, ...cleanedUser } = user.get({ plain: true });
  return cleanedUser;
};

module.exports = { cleanUser };
